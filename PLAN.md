# Roadmap

1. **Driving prototype (built).** The bus, the airport-to-IUBAT map, driving controls, two cameras, speedometer, directions, sound, and touch and keyboard play.
2. **Passengers.** Stop at the four shelters, open the door, students board and get off, seats fill up. `BUS_STOPS` in `src/world/cityData.js` already has positions.
3. **Traffic.** Cars, CNGs, rickshaws and other buses following the road graph on the left, plus junction signals. `RoadNetwork` supplies lanes and routes; moving vehicles need a dynamic collision pass.
4. **Checkpoints and missions.** Timed runs, route choices, smooth-driving score, fines for collisions.
5. **World and progress.** Night and monsoon rain, more of the route, saved best times, extra bus liveries.

Each phase should be a new class in `src/systems/`, registered with `game.addSystem()`.
