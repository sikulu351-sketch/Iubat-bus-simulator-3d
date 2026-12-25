# IUBAT UNIVERSITY BUS SIMULATOR 3D

A 3D driving game for desktop and Android browsers. You drive the yellow IUBAT University bus from Hazrat Shahjalal International Airport to the campus in Uttara, Dhaka.

The map is a compressed version of the real trip (about 1.6 km): airport access road, Dhaka–Mymensingh Highway, Sonargaon Janapath, then Embankment Drive Road beside the Turag. It is stylised, not surveyed.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or ↑ | Accel pedal |
| Brake | Space, or S / ↓ | Brake pedal |
| Reverse | Hold S / ↓ after stopping, or press R and accelerate | D / R switch, then Accel |
| Steer | A D or ← → | On-screen wheel |
| Horn | H | Horn button |
| Cab / outside view | C | Cab view button |
| Look around | Drag the view | Drag the view |
| Pause, mute | P or Esc, M | Buttons at the top |

Pause also offers "Put the bus back on the road" if you get stuck.

## Technology

- [Three.js](https://threejs.org) and plain JavaScript modules, bundled by Vite
- Every model, texture and sound is generated in code, so there are no paid assets or APIs
- Anek Bangla font (SIL Open Font License), bundled with the site

## Run it locally

```bash
npm install
npm run dev
```

## What comes next

See [PLAN.md](PLAN.md).
