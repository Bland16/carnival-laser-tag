// IR game controller handle; mm. Prototype, verify fit before full assembly.
// x = front/back (front negative), y = height, z = left/right.
// Exports lie exterior down, cavities up; supports required for rounded exterior.
$fn=48;
part="left"; // left, right, test_left, test_right, assembled, collar
extension=9.5;
bolt_clearance=3.55;
flat=5.8; // 5.5 mm M3 nut, flats parallel to feed direction
slot=2.8; // for 2.4 mm thick nut
seat=8; // distance from seam to nut bearing face
pin_d=2.4; hole_d=2.75;
module rr(w,d,r=5){offset(r=r) square([w-2*r,d-2*r],center=true);}
module section(y,w,d){translate([0,y,0]) rotate([90,0,0]) linear_extrude(.2,center=true) rr(w,d);}
module envelope(){
 hull(){section(0,40,34);section(8,40,34);}
 hull(){section(8,40,34);section(35,36,34);section(85,38,34);}
 hull(){section(85,38,34);section(99,44,34);section(119.9,44,34);}
}
module guard(){
 // Rounded guard, integral with the shells; front button is at y=106.
 linear_extrude(7,center=true) difference(){
 hull(){translate([-17,116]) circle(4);translate([-65,116]) circle(4);translate([-61,87]) circle(5);translate([-16,87]) circle(4);}
 hull(){translate([-11,112.5]) circle(3);translate([-61,112.5]) circle(3);translate([-57,94]) circle(3);translate([-11,94]) circle(3);}
 }
}
module blank(){union(){envelope();guard();
 // 32 x 24 neck, measured above y=120.
 translate([-16,119,-12]) cube([32,1+extension,24]);
 // Stop for bottom sliding collar, on outside only.
 for(x=[-21.2,19.5]) translate([x,9,-10]) cube([1.7,2,20]);
}}
module voids(){
 translate([-14,12,-13]) cube([27,81,26]);
 // Upper chamber for switch body, nut and wiring; board ends at y=92.
 translate([-19,97,-12]) cube([34,20,24]);
 // Link between chambers and wire path through neck.
 translate([-8,90,-8]) cube([16,45,16]);
 // Switch entry through front wall. NO/NC button nominal 12 mm body.
 translate([-28,106,0]) rotate([0,90,0]) cylinder(d=12.3,h=12);
 // Four rear-facing coin motor recesses. Leave at least ~1.5 mm skin.
 for(y=[22,42,62,82]){
 translate([12.8,y,0]) rotate([0,90,0]) cylinder(d=10.6,h=3.5);
 translate([11.8,y-1.5,-2]) cube([4,3,4]);
 }
}
module supports(){
 // PCB rests on four pads at z=-10. Board x=-12..8, y=12.5..92.5.
 for(x=[-12,5],y=[14,87]) translate([x,y,-13.2]) cube([3,4,3.2]);
 // Board end stops; secure to pads with thin removable adhesive.
 translate([-12,10.5,-13]) cube([20,1.5,5]);
 translate([-12,93,-13]) cube([20,1.5,5]);
}
module shell(){union(){difference(){blank();voids();}supports();}}
module pins(){for(p=[[-16,7],[16,7],[-17,95],[17,95],[-19.5,118],[19.5,118]]) translate([p[0],p[1],-.3]) cylinder(d=pin_d,h=3.3);}
module sockets(){for(p=[[-16,7],[16,7],[-17,95],[17,95],[-19.5,118],[19.5,118]]) translate([p[0],p[1],-.1]) cylinder(d=hole_d,h=3.6);}
module half_left(){union(){intersection(){shell();translate([-80,-1,-40]) cube([160,140,40]);}pins();}}
module half_right(){difference(){intersection(){shell();translate([-80,-1,0]) cube([160,140,40]);}sockets();}}
// Gentle backward rake at bottom relative to top; matching halves share shear.
module rake(){multmatrix([[1,-.10,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]) children();}
module collar(){difference(){linear_extrude(8) rr(45,39,6);multmatrix([[1,0,-.10,.4],[0,1,0,0],[0,0,1,0],[0,0,0,1]]) translate([0,0,-.1]) linear_extrude(8.2) rr(40.5,34.5,5.25);}}
// Transform to body coordinates AFTER rake: translate([-.45,4.5,0]).
module mounted(left){
 difference(){
  rake() if(left) half_left(); else half_right();
  // Rear-loaded nut slots, one per half. Two M3x16, heads seated in V1 recesses.
  translate([.45,125.5,0]) scale([1,1,left?-1:1]){
   translate([0,0,1.25]) cylinder(d=bolt_clearance,h=15);
   translate([0,0,seat-slot]) hull() for(dx=[0,6])
    translate([dx,0,0]) cylinder(d=flat/cos(30),h=slot,$fn=6);
  }
 }
}
module output_half(left,test){
 translate([0,0,17]) rotate([0,left?0:180,0]) intersection(){
   mounted(left);
   translate([-100,test?80:-1,-30]) cube([200,150,60]);
 }
}
if(part=="left"||part=="test_left") output_half(true,part=="test_left");
if(part=="right"||part=="test_right") output_half(false,part=="test_right");
if(part=="collar") collar();
if(part=="assembled") translate([-.45,4.5,0]) {color("cyan") mounted(true); color("orange",.6) mounted(false);}
