<div align="center">

# Infrared Laser Tag Blaster

**3D-printed, built from two 555 timers, with no microcontroller inside.**

<img src="docs/media/gun-assembled.jpg" alt="The finished 3D-printed blaster in teal, pink and gold" width="420">

[![Watch the demo](docs/media/demo-poster.jpg)](https://github.com/Bland16/carnival-laser-tag/raw/main/docs/media/demo.mp4)

**[Download the demo video](https://github.com/Bland16/carnival-laser-tag/raw/main/docs/media/demo.mp4)** (9 MB download)

</div>

Let go of the trigger and the blaster fires one invisible flash of infrared light and kicks in your hand. A sensor across the room picks up the hit.

## How it works

1. **Trigger.** Letting go of the trigger starts the first 555 timer. It fires one shot, then blocks the next for about half a second.
2. **Flash.** The second 555 flickers an infrared LED at 38 kHz for a few thousandths of a second. The flicker lets a sensor tell the shot apart from sunlight and lamps.
3. **Kick.** Three vibration motors buzz in the handle.
4. **Hit.** Any 38 kHz infrared receiver can see the shot. Ours is a TSOP38238 on a Raspberry Pi.

## Build it

<img src="docs/media/gun-open.jpg" alt="The blaster opened up, showing the circuit board, trigger button and vibration motors" width="420">

- [Schematic (PDF)](hardware/gun/laser_tag_schematic.pdf), also as [SVG](hardware/gun/laser_tag_schematic.svg) and [KiCad](hardware/gun/laser_tag_schematic.kicad_sch)
- [Parts list](hardware/gun/parts-list.xlsx)
- [3D-printed parts](hardware/cad)

**Known issue:** on a low battery, MOSFET Q2 may not switch on fully and shots can drop out. Fresh AA batteries help.

## Wire up a target

| TSOP38238 | Raspberry Pi Zero 2 W |
|---|---|
| OUT | Pin 5 (GPIO3) |
| GND | Any ground pin |
| VS | **3.3 V** (pin 1 or 17) |

> [!WARNING]
> Never power the sensor from 5 V. It can damage the Pi.

[The setup guide](docs/wiring.md) covers connecting the Pi, installing the receiver and watching each hit land.

## Bonus: something to shoot at

![Tin Can Alley: stacked tin cans on gold planks under string lights, with an aiming ring](docs/media/game.png)

**Tin Can Alley** is a small shooting gallery for your laptop. Fire at the sensor while the ring is over a can.

Install [Python](https://www.python.org/downloads/) 3.10 or newer, download this repo and double-click `play.bat`. On Mac or Linux, run `python3 laptop/play.py`. No blaster yet? Click or press Space to shoot. M mutes the sound.

To play your own music, put MP3s in the `music` folder.

## Credits

- **Jack Meehan:** CAD, vibration motors and receiver circuit
- **Sarah Bland:** 555-timer soldering and the whole gun circuit
- **Both:** final assembly

Game music: Clowning Around by Shane Ivers - https://www.silvermansound.com. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), downloaded December 19, 2026.

Game fonts: Rye and Oswald, under the [SIL Open Font License](game/fonts/OFL.txt).

## License

The code is under the [MIT License](LICENSE). Our hardware files, documentation and artwork are under [CC BY 4.0](LICENSE-CC-BY-4.0). The music and fonts, including the song in the demo video, keep their own licenses.

<details>
<summary>Running the tests</summary>

```bash
pip install pytest gpiozero
python -m pytest tests
node --test tests/logic.test.mjs
```

</details>
