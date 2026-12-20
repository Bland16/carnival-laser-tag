// ARC 3 | removable power module | mm | X rear, Y width, Z up
part="shell"; // shell, drawer, collar, gauge, rocker, assembly
$fn=72;
cutL=19.5; cutW=13.5; pilot=2.6;
holderL=43.9; holderW=37.2;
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
module axial(x,y,z) {translate([x,y,z])rotate([0,90,0])children();}
module block(x,len,w,h,r){
 axial(x,0,-2)linear_extrude(len)offset(r=r)square([h-2*r,w-2*r],center=true);
}
module rock(){translate([41,0,29])cube([cutL,cutW,8],center=true);}
module shell(){
 difference(){
 union(){
 difference(){
 block(0,66,48,64,8);
 block(4,64,42,58,5);
 axial(-1,0,0)cylinder(d=32.8,h=6);
 rock();
 // 2 mm panel under rocker
 translate([41,0,26])cube([26,18,4],center=true);
 for(s=[-1,1],i=[0:2])translate([37+i*7,s*24,13])rotate([0,24,0])cube([3,1.5,13],center=true);
 }
 for(y=[-17.5,17.5])axial(49,y,10)cylinder(d=9,h=17);
 }
 for(y=[-17.5,17.5])axial(51,y,10)cylinder(d=pilot,h=17);
 }
}
// cradle center x=38. Two adhesive pads under holder middle. Pin wells at both ends.
module cradle(){intersection(){block(8,60,41,57,4.5);union(){
 translate([38,0,-29])cube([56,39,3],center=true);
 for(y=[-8,8])translate([38,y,-25])cube([21,6,5.2],center=true);
 for(s=[-1,1]){
 translate([38,s*(holderW/2+.8),-24])cube([52,1.6,8],center=true);
 translate([38+s*(holderL/2+.9),0,-24])cube([1.8,37.8,8],center=true);
 }
}}}
module drawer(){
 difference(){
 union(){block(66,4,48,64,8);cradle();}
 for(y=[-17.5,17.5]){
 axial(65,y,10)cylinder(d=3.5,h=6);
 axial(68.5,y,10)cylinder(d=6.8,h=3);
 }
 for(i=[0:2])axial(69.25,0,-21+i*4)linear_extrude(2)offset(r=.8)square([.6,23],center=true);
 }
}
// flange starts at local z=0 on bed; mounted z=0 at X=9
module collar(){
 difference(){
 union(){
 cylinder(d=39,h=5);
 translate([0,0,19])rotate([0,180,0]) male_thread(32,30,14.2);
 }
 translate([0,0,-1])cylinder(d=13,h=22);
 for(i=[0:11])rotate([0,0,i*30])translate([20,0,-1])cylinder(d=4,h=7);
 for(i=[0:3])rotate([0,0,90*i])translate([11,0,-1])cylinder(d=4,h=4.5);
 }
}
if(part=="shell")rotate([0,-90,0])shell();
if(part=="drawer")translate([0,0,70])rotate([0,90,0])drawer();
if(part=="collar")collar();
if(part=="rocker")translate([-41,0,-28])difference(){translate([41,0,29])cube([30,21,2],center=true);rock();}
if(part=="gauge")translate([-38,0,30.5])cradle();
if(part=="assembly"){
 color("steelblue",.4)shell(); color("darkorange")drawer();
 color("silver")translate([9,0,0])rotate([0,-90,0])collar();
 color("dimgray")translate([38,0,-12])cube([42.9,36.2,20],center=true);
 color("black")translate([41,0,20])cube([18.8,12.7,21.4],center=true);
}
