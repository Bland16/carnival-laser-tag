<div align="center">

# IR LED Blaster

**A 3D-printed infrared blaster run by two 555 timers and three MOSFETs, with no microcontroller inside.**

Built by Sarah Bland and Jack Meehan for EFS 2 (Signal & Circuit Analysis), Boston College, December 2026

<img src="docs/media/gun-assembled.jpg" alt="The finished 3D-printed blaster in teal, pink and gold" width="420">

https://github.com/user-attachments/assets/94eb0ae2-d970-4e68-9d52-2292eb2fbc97



</div>

Let go of the trigger and the blaster fires one invisible flash of infrared light and kicks in your hand. A sensor across the room picks up the hit.

## At a glance

| | |
|---|---|
| **Shot cooldown** | about 0.5 s, set by an NE555 one-shot (470 kΩ, 1 µF) |
| **IR carrier** | 38 kHz from an NE555 astable, tunable from 28 to 46 kHz |
| **Burst per shot** | about 4 ms, gated by an RC differentiator |
| **Range** | hits from over 10 m on fresh batteries |

## Who did what

- **Sarah Bland, Circuit Design Lead:** blaster circuit design, KiCad schematic, soldering, subcircuit testing and 38 kHz tuning
- **Jack Meehan:** CAD and receiver circuit
- **Both:** haptics and final assembly
- **Software:** Jack wrote the original receiver code. The receiver and game code were then expanded with Claude, an AI assistant.

## How it works

1. **Trigger.** Letting go of the trigger starts the first 555 timer. It fires one shot, then blocks the next for about half a second.
2. **Flash.** The second 555 flickers an infrared LED at 38 kHz for a few thousandths of a second. The flicker lets a sensor tell the shot apart from sunlight and lamps.
3. **Kick.** Three vibration motors buzz in the handle.
4. **Hit.** Any 38 kHz infrared receiver can see the shot. Ours is a TSOP38238 on a Raspberry Pi.

## Schematic

[![KiCad schematic of the blaster circuit](hardware/gun/laser_tag_schematic.svg)](hardware/gun/laser_tag_schematic.pdf)

## How we tested it

1. Tested each subcircuit on its own before final assembly.
2. Checked both 555s with a multimeter for supply shorts, pin 8 to pin 1.
3. Calculated the trimmer setting for 38 kHz and set it.
4. Fired at the receiver and registered hits from over 10 m on fresh batteries.

## Build it

<img src="docs/media/gun-open.jpg" alt="The blaster opened up, showing the circuit board, trigger button and vibration motors" width="420">

- [Schematic (PDF)](hardware/gun/laser_tag_schematic.pdf), also as [SVG](hardware/gun/laser_tag_schematic.svg) and [KiCad](hardware/gun/laser_tag_schematic.kicad_sch)
- [Parts list](hardware/gun/parts-list.xlsx)
- [3D-printed parts](hardware/cad)

**Known issue:** on a low battery, MOSFET Q2 may not switch on fully and shots can drop out. Fresh batteries help.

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

![The shooting gallery game: stacked tin cans on gold planks under string lights, with an aiming ring](docs/media/game.png)

The **shooting gallery** is a small game for your laptop. Fire at the sensor while the ring is over a can.

Install [Python](https://www.python.org/downloads/) 3.10 or newer, download this repo and double-click `play.bat`. On Mac or Linux, run `python3 laptop/play.py`. No blaster yet? Click or press Space to shoot. M mutes the sound.

To play your own music, put MP3s in the `music` folder.

## Credits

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
