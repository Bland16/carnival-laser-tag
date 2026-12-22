# IR blaster | Printing and assembly

This folder contains the printable parts for our infrared laser tag transmitter. The blaster uses a 38 kHz infrared LED signal to register hits on a separate receiver. The barrels are hollow light shields, not lenses.

**For one complete set, print ten pieces:** one barrel, three battery pod parts, three grip parts and two housing halves and one LED carrier. Start with the 45 mm barrel if you're building the original configuration. For custom dimensions, see the [OpenSCAD guide](Editable_CAD/README.md).

## Print list

| STL file | Qty. | Purpose |
| --- | ---: | --- |
| `Barrel_30mm.stl` | Choose one | Shortest shield; most forgiving starting point |
| `Barrel_45mm.stl` | | Original length |
| `Barrel_60mm.stl` | | Longer shield for more precise aiming |
| `Barrel_75mm.stl` | | Longest shield |
| `Battery_pod_collar.stl` | 1 | Rotating threaded connection to the housing |
| `Battery_pod_drawer.stl` | 1 | Removable tray for the battery holder |
| `Battery_pod_shell.stl` | 1 | Encloses the drawer and holds the power switch |
| `Grip_bottom_collar.stl` | 1 | Slides over the grip halves to hold the bottom together |
| `Grip_left.stl` | 1 | One half of the grip and finger guard |
| `Grip_right.stl` | 1 | Mating half of the grip and finger guard |
| `LED_carrier.stl` | 1 | Centers the IR LED at the front of the housing |
| `Housing_base.stl` | 1 | Locates the main board and captures the grip and emitter |
| `Housing_cover.stl` | 1 | Closes the housing while keeping the electronics accessible |

## Before printing

We printed primarily on **Bambu Lab X1 Carbon and P2S printers**, using both **PLA and PETG**. The settings below are suggested starting points, not a required slicer profile.

- Import in millimeters at 100% scale. Start with a 0.4 mm nozzle, 0.20 mm layers, three walls and 15–20% infill.
- **Housing and grip:** place the exterior down and the open cavities up. Preview the rounded edges and finger guard for unsupported areas. Use local supports where needed, keeping them away from alignment holes and nut pockets.
- **Barrels and pod collar:** print upright with the broad end on the bed. Inspect the first layer for material spreading into the threads. Remove any brim before checking fit.
- **Pod:** print the shell with the drawer opening up and the drawer with its rear face on the bed. Check the switch opening and holder fit before wiring.
- Print the LED carrier flat with the wider recess facing up. Use the same material and profile for all four barrels when comparing them. Check that IR isn't passing through the walls; visible opacity alone isn't a reliable test.

## Hardware and electronics to have on hand

- Populated 60 × 80 mm main board, 5 mm IR emitter and a small amount of hot glue for securing the boards.
- 12 mm momentary push button with retaining nut. For haptic feedback, use the 20 × 80 mm grip board and three 10 mm coin motors.
- Two-cell CR123A holder, two 3 V CR123A cells, a two-terminal rocker switch and insulated wiring.
- M3 hardware: three housing bolts with matching hex nuts, two short grip screws for the split mount, and two drawer screws suited to the printed pilot holes. Check engagement on the dry fit. We designed around 16 mm and 25–30 mm hardware; the lengths aren't interchangeable at every location.
- Optional clear acrylic for the two side windows and top window. Measure the printed recesses before cutting, especially if using a modified cover.

## Assembly

Keep the batteries out while soldering or fitting the electronics. Test the circuit outside the enclosure first. **We used small dabs of hot glue to secure both PCBs** after checking their fit. Apply glue at the board edges, clear of solder joints, the tuning potentiometer and the shell seam. Leave the boards accessible for repairs.

| Acrylic component | Quantity | Suggested cut dimensions |
|---|---:|---|
| Side windows | 2 | 62 × 18 × 3 mm |
| Top window | 1 | 58 × 12 × 3 mm |

1. **Dry-fit the printed parts.** Seat the grip in the open shell and check that the shoulder and guard sit flush. Bring the housing halves together by hand. Try both threaded connections without forcing them. If a gap remains, look for support material or a pin that hasn't seated before tightening anything.
2. **Load the grip.** Install the momentary button and retaining nut. Seat the motors in their recesses and lay the small board in its pocket. The grip accommodates up to four 10 mm coin vibration motors. Our final implementation used three motors, mounted in the recessed pockets along the rear of the grip. Route the switch and motor leads up through the neck, clear of the pins and screw paths. Close the halves and slide the bottom collar up to its stop. Check that the button returns freely.
3. **Populate the housing base.** Seat the hex nuts in the three internal pockets before closing the shell. Place the main board against its guides and lower stop. Center the IR LED in its carrier with the dome facing forward and seat the flange in the front pocket.
4. **Join the grip and housing.** Feed the leads through the neck opening, seat the grip and connect its wiring. With the split mount, use a short screw from each side rather than one long through-bolt. Check that the screws don't bottom out against one another.
5. **Route the rear power leads.** Leave enough slack to connect the pod and remove its drawer. Keep wires away from the housing seam and bolt holes. Fit the cover over the alignment pins and tighten the three housing bolts evenly by hand.
6. **Fit the battery pod.** With the drawer out, insert the collar from inside the pod shell so its threaded end projects toward the housing. Feed the power leads through the center. Hold the shell still and turn the collar from inside to attach it without winding up the wires. We used a WAGO lever connector between the battery holder’s negative lead and the main board ground. Keep it accessible from the drawer opening so you can release the holder without desoldering that lead. Install the rocker and secure the holder to the drawer, leaving room beneath its terminals. Check that the drawer slides without pulling the leads, then secure it with the two rear screws.
7. **Finish the exterior.** Test-fit the acrylic and bond it only to the recessed ledges. Keep adhesive off the housing seam. Screw the selected barrel on by hand.
8. **Test the assembly.** Verify supply polarity and check for shorts before installing the cells. Confirm that the rocker turns the unit off, the button moves freely and the receiver registers a hit. If vibration is installed, check that the motors stop between shots.

## Changing batteries

Switch the blaster off, remove the rear screws and slide out the drawer just far enough to reach the WAGO connector. Lift the lever on the holder side and release the negative wire if you need more room. The positive lead is still attached to the rocker, so don’t pull the drawer past the available slack. Replace both cells, check polarity, fully reinsert the ground wire and close the lever. Give it a gentle tug, then tuck the wiring clear of the drawer edges before closing.

## Why the parts are split this way

The grip opens so the board and motors can be laid in from the side instead of threaded through a narrow handle. The battery drawer lets us replace cells without unscrewing the pod. The separate rotating collar prevents the wires from twisting when attaching the pod.

We kept the barrel mount and opening the same across all four lengths. A longer tube can block more off-axis light, but it doesn't focus the LED or guarantee greater range. To compare difficulty, keep the receiver and distance fixed and move the aim sideways until hits stop registering. Reflections from nearby walls can affect the result.
