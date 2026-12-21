// IR GAME BLASTER BODY V3. Units: mm. Custom plastic threads, NOT ISO.
// Coordinates match Handle_V4: front=-X, up=+Y, width=Z. Handle unchanged.
// Whole-body print orientations below place outer side on bed, open side up.
$fn=48;
part="base";
edge_r=10; // exterior roll, mm
// Acrylic window parameters (mm)
acrylic_thickness = 3;
glue_clearance = 0.1;
side_ledge = 3.5;
top_ledge = 3;

pocket_depth = acrylic_thickness + glue_clearance;
side=22; wall=3;
thread_clearance=.35; // radial clearance: +0.70 on female diameters
neck_clearance=.35;
bolt_d=3.4;
bolts=[[-101,143],[-98,191],[28,184]];
align=[[-65,128],[20,128],[-65,202],[37,178]];
module yz_cylinder(x,y,d,h,dir=1){translate([x,y,0]) rotate([0,dir*90,0]) cylinder(d=d,h=h);}
// Helical trapezoidal thread, root and crest flats. Pitch 3; single start RH.
module tooth(major=32,root=30,pitch=3,len=12){
 n=ceil((len/pitch+2)*36);
 points=[for(i=[0:n],j=[0:3]) let(a=i*10,z=i*pitch/36-pitch,
 r=(j==0||j==3)?root/2-.15:major/2,
 dz=j==0?-1:j==1?-.35:j==2?.35:1) [r*cos(a),r*sin(a),z+dz]];
 faces=concat([[3,2,1],[3,1,0]],
 [for(i=[0:n-1],j=[0:3],k=[0:1]) let(a=4*i+j,b=4*i+(j+1)%4,c=4*(i+1)+(j+1)%4,d=4*(i+1)+j) k==0?[a,b,c]:[a,c,d]],
 [[4*n,4*n+1,4*n+2],[4*n,4*n+2,4*n+3]]);
 intersection(){polyhedron(points=points,faces=faces,convexity=12);cylinder(d=major+1,h=len);}
}
module male_thread(major=32,root=30,len=12,clear=0){
 union(){cylinder(d=root+2*clear,h=len);tooth(major+2*clear,root+2*clear,3,len);}
}
module outline(){polygon([[-115,140],[-106,125],[24,125],[40,140],[40,190],[25,205],[-92,205],[-115,188]]);}
module interior(){polygon([[-109,142],[-102,131],[21,131],[34,143],[34,187],[22,199],[-89,199],[-109,185]]);}
module neck_void(){
 // Existing tab uses X shear of -0.10*Y, not a simple rectangular vertical slot.
 multmatrix([[1,-.1,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]])
 translate([-16-neck_clearance,118,-12-neck_clearance]) cube([32+2*neck_clearance,16.6,24+2*neck_clearance]);
 // Wiring exit above neck, joins board cavity.
 translate([-22,133,-8.5]) cube([18,10,17]);
}
module body_blank(){union(){
 // Rounded perimeter. Local flat roof frame and fastening lands.
 hull() for(s=[-1,1],a=[0:5:90])
 translate([0,0,s*(21.95-edge_r+edge_r*sin(a))]) linear_extrude(.1,center=true)
 offset(r=2+edge_r*cos(a),$fn=64) offset(delta=-edge_r-2) outline();
 hull() for(x=[-78.5,-19.5],z=[3,16])
 translate([x,201,z]) rotate([-90,0,0]) cylinder(d=4,h=4);
 translate([0,130,-22]) cylinder(d=10,h=44);
 // Cosmetic glue island, 28 x 14 flat, no hardware interface
 hull() for(x=[-3,21],z=[-5,5]) translate([x,204.7,z]) rotate([-90,0,0]) cylinder(d=4,h=2.3);
 // Neck socket extends only above the existing finger guard.
 translate([-34,124.5,-17]) cube([42,13,34]);
 // Front optical mount and custom 28 mm screw-on hood interface.
 yz_cylinder(-112,165,34,6,-1);
 translate([-118,165,0]) rotate([0,-90,0]) male_thread(28,26,10);
 // Rear port: thick base with central wire hole; female screw opening at back.
 yz_cylinder(34,165,40,20,1);
}}
module body_shell(){difference(){
 body_blank();
 // Back the rolled edges with interior haunches, clear of board and solder pads.
 hull() for(s=[-1,1],step=[0,1])
 translate([0,0,s*(15.45+step*3.5)]) linear_extrude(.1,center=true)
 offset(delta=-step*2.8) interior();
 neck_void();
 // Small optical cartridge captive flange seat, open when body is split.
 yz_cylinder(-111.7,165,26,3.6,-1);
 yz_cylinder(-115.1,165,20.4,14,-1);
 yz_cylinder(-108,165,12,4.1,-1);
 // Rear thread and wire passage. Only isolated wires/connector carry power.
 translate([40,165,0]) rotate([0,90,0]) male_thread(32,30,14.2,thread_clearance);
 yz_cylinder(33,165,12,8,1);
 // Lead-in mouth on rear female port.
 translate([53,165,0]) rotate([0,90,0]) cylinder(d1=31.0,d2=33.4,h=1.1);
}}
module board_supports(){
 // Board occupies X=-89..-9, Y=135..195, Z=-12..-10.4.
 for(x=[-88,-13],y=[137,190]) translate([x,y,-19.1]) cube([4,4,7.1]);
 // Edge guides and a low bottom stop, no assumed perfboard-hole pattern.
 for(x=[-91.5,-7.5]) translate([x,139,-19.1]) cube([1,52,10]);
 for(x=[-88,-45]) translate([x,132.5,-19.1]) cube([28,1,10]);
 // Wire tie anchors near rear and front, separate from board edges.
 for(p=[[-101,155],[22,155]]) difference(){
 translate([p[0]-3,p[1]-4,-19.1]) cube([6,8,5]);
 translate([p[0]-4,p[1]-1.3,-17.3]) cube([8,2.6,1.8]);
 }
}
module body_with_bosses(){union(){
 body_shell();
 // Screw bosses; base receives drop-in hex nuts from split face.
 // Reinforced backing around acrylic windows
for(s=[-1,1])
 translate([-50,165,s*18.5])
 cube([67,23,3],center=true);
 for(p=bolts) translate([p[0],p[1],-22]) cylinder(d=10,h=44);
}}
module screw_cuts(){
// 3 mm acrylic with 0.1 mm additional pocket depth
// 3.5 mm side ledges and 3 mm top ledge
 for(s=[-1,1]) scale([1,1,s]){
// Outer acrylic indentation
translate([-50,165,22])
 cube([62.5,18.5,2*pocket_depth],center=true);

// Smaller opening through housing
translate([-50,165,20])
 cube([62.5-2*side_ledge,
       18.5-2*side_ledge,
       12],center=true);
 // inlaid sweep and diagonal accents
 translate([0,0,21.25]) linear_extrude(1.2){
 polygon([[-100,178],[-82,182],[-23,182],[-13,192],[-24,185],[-84,185]]);
 polygon([[-91,152],[-80,146],[-26,146],[-10,139],[-27,149],[-80,149]]);
 for(i=[0:2]) translate([-14+i*8,156]) polygon([[0,0],[4,0],[12,18],[8,18]]);
 }
 }
 // Offset skylight stays on cover so adhesive never seals the seam.
// Top acrylic indentation
translate([-49,205,9.5])
 cube([58.5,2*pocket_depth,12.5],center=true);

// Top viewing opening
translate([-49,201,9.5])
 cube([58.5-2*top_ledge,
       12,
       12.5-2*top_ledge],center=true);
 for(p=bolts){
 translate([p[0],p[1],-16]) cylinder(d=bolt_d,h=39);
 translate([p[0],p[1],-5]) cylinder(d=6.8,h=5.2,$fn=6);
 translate([p[0],p[1],18.7]) cylinder(d=6.6,h=4);
 }
 // V4 independent neck screws.
 translate([0,130,-23]) cylinder(d=bolt_d,h=46);
 translate([0,130,-22.1]) cylinder(d=6.6,h=3.3);
 translate([0,130,18.7]) cylinder(d=6.6,h=4);
}
module base_raw(){difference(){union(){
 intersection(){body_with_bosses();translate([-150,110,-23]) cube([220,110,23]);}
 board_supports();
 for(p=align) translate([p[0],p[1],-.3]) cylinder(d=2.5,h=3.3);
 }screw_cuts();neck_void();}}
module cover_raw(){difference(){
 intersection(){body_with_bosses();translate([-150,110,0]) cube([220,110,23]);}
 screw_cuts();
 for(p=align) translate([p[0],p[1],-.1]) cylinder(d=2.85,h=3.5);

}}
module led_carrier(){difference(){
 cylinder(d=25.4,h=3);
 translate([0,0,-.1]) cylinder(d=5.3,h=3.2);
 // Flange pocket at rear; insert LED from rear, lens points to +Z.
 translate([0,0,-.1]) cylinder(d=6.3,h=1.1);
}}
module barrel(){difference(){
 union(){cylinder(d=34,h=14);translate([0,0,14]) cylinder(d1=30,d2=26,h=31);}
 translate([0,0,-.1]) male_thread(28,26,11.5,thread_clearance);
 translate([0,0,10.8]) cylinder(d=18,h=35);
 translate([0,0,-.1]) cylinder(d1=29.4,d2=26.7,h=1.2);
}}
module rear_male_test(){difference(){union(){cylinder(d=36,h=3);translate([0,0,3]) male_thread(32,30,10);}translate([0,0,-.1]) cylinder(d=12,h=14);}}
module rear_female_test(){difference(){cylinder(d=40,h=10);translate([0,0,-.1]) male_thread(32,30,10.2,thread_clearance);}}
module neck_test(){difference(){
 translate([-34,124.5,-17]) cube([42,12.5,34]);neck_void();
 translate([0,130,-18]) cylinder(d=3.4,h=36);
}}
if(part=="base") translate([0,0,22]) base_raw();
if(part=="cover") translate([0,0,22]) rotate([0,180,0]) cover_raw();
if(part=="led_carrier") led_carrier();
if(part=="barrel") barrel();
if(part=="rear_male_test") rear_male_test();
if(part=="rear_female_test") rear_female_test();
if(part=="neck_test") translate([0,0,-124.5]) rotate([90,0,0]) neck_test();
if(part=="assembly"){
 color([.12,.2,.26]) base_raw();color([.25,.45,.50]) cover_raw();
 color("orange") translate([-112,165,0]) rotate([0,-90,0]) led_carrier();
 color("orange") translate([-118,165,0]) rotate([0,-90,0]) barrel();
}
