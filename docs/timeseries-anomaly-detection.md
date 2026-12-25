# Specification: Timeseries anomaly detection

Status: phases 1 and 2 are implemented. Replaces the "Integrate Prophet, store in Influx" idea.

Code: `telemetry-api/internal/anomaly`, `telemetry-api/anomaly_job.go`, `alerts/src/models/anomalyRule.ts`, `src/shared/charts/WeightAnomalies.tsx`.

## Goal

Tell the beekeeper that something unusual happened in a hive without asking them to configure thresholds:
sudden weight loss (swarm, theft), gradual loss (robbing), brood nest cooling, broken sensor.

`alerts` already covers user-defined thresholds. This feature adds detection against the hive's own normal behaviour.

## Decisions

| Question | Decision | Why |
| --- | --- | --- |
| Storage | PostgreSQL, `telemetry-api` database | Already the telemetry store. ClickHouse is only used for logs (`clickstack`) |
| First detector | Robust statistics in Go | Best or equal to the AI models in the test below, no new service, explainable |
| Prophet | Not used | Weakest on swarms, slow, a harvest breaks its trend |
| AI models | Phase 3, must beat the detector on labelled data | Chronos works without training, but does not win yet |
| Beekeeper actions | Matched with `hive_logs` before notifying | Most large weight changes are the beekeeper's own work |

## Evidence

Data: [9 smart hives, Ukraine, May-August 2024](https://doi.org/10.5281/zenodo.17966409) (CC BY 4.0), hourly weight,
temperature, humidity and a beekeeper event log. RAW files were used, as the CLEAN ones are interpolated using future values.

The log has no swarms or robbing, so these were **simulated** on top of the real data: swarm (1.5-3 kg at once),
robbing (2-4 kg over 6 h), brood cooling (inside temperature falls to ambient over 24 h).
Every detector sees only the past. Its threshold is chosen on the other 8 hives, aiming at 1 unexplained detection per hive per month.

| Detector | Unexplained per hive-month | Logged weight events | Swarm (sim.) | Robbing (sim.) | Runs |
| --- | --- | --- | --- | --- | --- |
| **Robust statistics** | 0.9 | 99% | 97% | 87% | 5 |
| Chronos-bolt-small, zero-shot | 1.0 | 96% | 95% | 47% | 2 |
| Hourly change threshold (like alert rules today) | 1.8 | 88% | 98% | 6% | 5 |
| IsolationForest, multivariate | 1.5 | 92% | 71% | 30% | 3 |
| Prophet, refitted daily | 0.9 | 94% | 40% | 45% | 2 |

Real data only, robust detector with z >= 8: 34 detections, 29 match the beekeeper log. Of the other 5,
4 are gains of 1.6-3.4 kg, probably nectar flow, and one is a jump that came back within hours. No unexplained losses.
The Go tests of telemetry-api repeat this check.

![Detections on real data](img/anomaly-detection-real-data.png)

What this does not prove:

- Simulated events are cleaner than real ones, and the detector was designed knowing their shape. Real swarm labels are needed.
- z >= 8 was chosen by looking at this dataset. It is one summer, one climate, one scale vendor.
- Brood cooling is weak: 42% found at 1 unexplained detection per hive-month. It must not notify in v1.
- Subtracting the change of neighbour hives gave no clear gain (robbing 81% vs 87%), so it is left out of v1.
- Entrance traffic was not tested, the dataset has none.

## Detector

Runs hourly per hive and metric:

1. **Clean.** Hourly medians. `0` means a sensor fault, not a value. Gaps up to 3 h are bridged.
2. **Measure the shift.** Current value minus the median of 4 earlier readings, for a 2 h and an 8 h distance.
   The shift must hold for 2 readings in a row, which removes wind and lifting artifacts.
3. **Compare with normal.** Subtract the median shift at the same hour over 14 days (foragers leave every morning),
   divide by the MAD, not less than 0.15 kg (2 h) or 0.35 kg (8 h).
4. **Group.** Hits less than 12 h apart are one incident.

Consequences: detection is 1-2 h late, and a new hive needs 7-14 days of data.

### Kinds and combining signals

| Kind | Condition | v1 |
| --- | --- | --- |
| `SUDDEN_LOSS` | at least 60% of the loss happened within 2 h | Notify |
| `GRADUAL_LOSS` | other losses | Notify |
| `GAIN` | shift up | Chart only |
| `TEMPORARY` | less than half of the shift remained | Chart only |
| `SENSOR_FAULT` | zeros, or silent for over 6 h | Not implemented |
| `BROOD_COOLING` | inside temperature below its norm | Not implemented |

Metrics are detected separately, then joined into one incident by time. Joint models hide which sensor caused the alarm,
and most hives lack some sensors. Combinations only suggest a cause, and stay hypotheses until confirmed by feedback:

- midday sudden loss of 1-4 kg + peak of bees out -> possible swarm
- gradual daytime loss + high entrance traffic -> possible robbing
- loss of most of the weight -> theft or fallen hive

## Architecture

```mermaid
flowchart LR
  sensors --> T[telemetry-api]
  T -->|hourly job| D[detector]
  D --> PG[(postgres: hive_anomalies)]
  W[web-app /time] -->|anomalies query, feedback| T
  A[alerts scheduler] -->|new anomalies| T
  A -->|hives of the user, hive logs| S[swarm-api]
  A --> N[email / SMS / Telegram]
```

- **telemetry-api** detects and stores. It knows nothing about users.
- **alerts** already maps users to hives, prevents duplicates and delivers, so it decides whether to notify.
- **web-app** shows markers on the charts and collects feedback.

### Data and API

- `beehive_weight_hourly`: hourly medians, so weeks of raw readings are not rescanned every hour
- `hive_anomalies`: results and feedback. `detector` lets a new model run in parallel unseen
- `anomalies(hiveIds, timeFrom, timeTo)` and `setAnomalyFeedback(id, feedback)`

telemetry-api does not know owners of hives, so for these two fields it asks swarm-api on behalf of the user.
The older metric queries still do not check ownership.

### Notifications (alerts)

Rule type `ANOMALY`, one switch per apiary under the weight chart, no threshold to fill in. Before sending:

1. Look for a `hive_logs` entry of the hive within 12 h (structure change, inspection, location move, collapse). If found, do not send.
2. Otherwise send, for example: *Hive #4 (Home): unusual weight loss of 2.3 kg within about 2 hours. Possible reasons: swarm, theft or honey extraction.*

Beekeepers often write the log later, so web-app matches logs again each time it shows an anomaly.

### UI (web-app)

- Markers on the weight chart of `/time`, reusing `Markers` from `PopulationChart`. Grey if explained by the log, red if not.
- List under the chart: what changed, by how much, the matching log entry, "What happened?" feedback.
  This feedback is the training data for phase 3.
- Later: "It was my work" could offer to add the missing hive log entry.
- Tier: Professional, same as the `/time` telemetry charts.

## Phases

1. ✅ **Detector + chart.**
2. ✅ **Notifications + feedback.**
3. **AI.** Run Chronos as a hidden second `detector` on real feedback, switch only if it wins. Separately, an LLM can explain
   an incident from its numbers, weather and hive log. It explains and never decides whether to alert.
4. **More signals.** Entrance traffic, brood temperature, weather.

## Open questions

1. There are no real hives with long weight history yet, so everything was checked only on the public dataset and simulations.
   Review the threshold after the first season.
2. `GRADUAL_LOSS` notifies from the start. If feedback shows false alarms, make it chart only.
