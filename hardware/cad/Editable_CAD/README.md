# Editable CAD | OpenSCAD

These four source files generate the printed parts for our IR blaster. For ready-to-print STLs, hardware and assembly, see the [print guide](../README.md).

All dimensions are in **millimeters**. The files are independent: changing a socket in one file does not update its mating part in another.

## Export a part

1. Open the relevant file in [OpenSCAD](https://openscad.org/). Save a working copy before editing.
2. Set the selector near the top of the file using the table below. Keep the quotation marks around string values. The barrel uses a number instead.
3. Preview with F5. Check that only the intended part is visible.
4. Render with F6, then choose **File → Export → Export as STL**. Use the corresponding filename from the print folder. Check dimensions and orientation in the slicer before printing.

| Source | Selector | Output |
| --- | --- | --- |
| `Barrels.scad` | `length_mm = 30;`, `45`, `60` or `75` | One barrel per export, e.g. `Barrel_45mm.stl` |
| `Battery Pod.scad` | `part = "collar";` | `Battery_pod_collar.stl` |
| | `part = "drawer";` | `Battery_pod_drawer.stl` |
| | `part = "shell";` | `Battery_pod_shell.stl` |
| `Grip.scad` | `part = "collar";` | `Grip_bottom_collar.stl` |
| | `part = "left";` | `Grip_left.stl` |
| | `part = "right";` | `Grip_right.stl` |
| `Housing.scad` | `part = "base";` | `Housing_base.stl` |
| | `part = "cover";` | `Housing_cover.stl` |
| | `part = "led_carrier";` | `led_carrier.stl` |

## Barrels.scad

For a different length, edit this line and render again:

```scad
length_mm = 60;
```

This is the **overall length**, including the 14 mm base. The tapered section is the overall length minus 14 mm. The 18 mm opening and threaded seat stay fixed. Use this file rather than scaling an STL or editing the fixed 45 mm example in the housing source.

## Battery Pod.scad

- `holderL` and `holderW` set the holder cradle dimensions. Check the loaded holder, underside terminals and wire bends before resizing the drawer.
- `cutL` and `cutW` control the rocker opening, not its outer bezel. `pilot` controls the drawer screw pilot diameter.
- Use `part = "gauge";` for the cradle or `part = "rocker";` for a small switch cutout test. Use `"assembly"` to inspect the relationship between the shell, drawer and collar.

## Grip.scad

Keep the upper mounting tab and finger guard shoulder aligned with the housing. The tab is angled, so a straight rectangular replacement can bind even if its width is correct. Check the wire path and screw alignment with both halves together.

If you change the grip profile, check the bottom collar as well. For a larger coin motor, check the remaining wall thickness behind the pocket before deepening it. The thin outer wall lets the vibration transfer to the hand while keeping the motor covered.

## Housing.scad

- `edge_r` controls the exterior rounding. The 10 mm radius softens the sides while retaining flat areas for the clear inlays.
- `neck_clearance` adjusts the grip socket. Use `part = "neck_test";` to check the fit before printing both large halves.
- `bolt_d` sets the clearance bore. The head recesses and nut pockets are separate cuts.
- The LED carrier has a 5.3 mm through-hole and a 6.3 mm rear flange recess. If adapting another LED, preserve the outside diameter so the carrier still seats in the housing.

### Acrylic windows

In `screw_cuts()`, each window uses a shallow pocket and a smaller through-opening. The difference leaves a shelf for the acrylic. The mirrored loop cuts both side windows; the top window is separate and stays on the cover so glue won't join the halves.

To widen the shelf by 1 mm on every edge, leave the pocket unchanged and shrink both in-plane dimensions of the through-opening by 2 mm. For thicker acrylic, deepen the shallow pocket from the exterior face and verify the remaining shelf in section. In the original 2 mm design the cutter is centered on the surface, so only half its depth enters the shell. Re-export both halves after changing the side windows.

### Thread compatibility

Both joints use custom single-start, 3 mm pitch printed threads, not standard metric hardware.

| Joint | Male part | Female part | Nominal major diameter |
| --- | --- | --- | ---: |
| Front | Housing | Barrel | 28 mm |
| Rear | Battery pod collar | Housing | 32 mm |

The original `thread_clearance = 0.35;` is radial, adding 0.70 mm to the female diameter. For a tight front joint, adjust the barrel's female clearance. For a tight rear joint, adjust the housing's female clearance. Use `"rear_male_test"` and `"rear_female_test"` in the housing file to test a revised fit. If changing the thread profile or pitch, update both mating sources together.
