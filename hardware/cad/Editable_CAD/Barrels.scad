// Infrared tag game | Arc V3 optical hood | mm
// Render one hood. Set length_mm to 35, 45 (original), or 55.
length_mm=75;
$fn=48;
thread_clearance=.35;
assert(length_mm>14);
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

module barrel(){difference(){
 union(){cylinder(d=34,h=14);translate([0,0,14]) cylinder(d1=30,d2=26,h=length_mm-14);}
 translate([0,0,-.1]) male_thread(28,26,11.5,thread_clearance);
 translate([0,0,10.8]) cylinder(d=18,h=length_mm-10);
 translate([0,0,-.1]) cylinder(d1=29.4,d2=26.7,h=1.2);
}}

barrel();
