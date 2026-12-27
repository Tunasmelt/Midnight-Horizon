// How bodywork folds: the same shader code for the player's car and for traffic.
/**
 * h = front left, front right, back left, back right, 0 to 1. A minus in front of the first means burnt out.
 * half = half the width and half the length of the car. The front of every model looks along -z.
 */
export const CRUSH_VERT = `
float crushAt(vec3 p,vec4 h,vec2 half_){float u=clamp(p.x/half_.x*.5+.5,0.,1.),v=clamp(p.z/half_.y*.5+.5,0.,1.);return mix(mix(abs(h.x),h.y,u),mix(h.z,h.w,u),v);}
vec3 crushBy(vec3 p,float k,vec2 half_){float e=min(1.,abs(p.z)/half_.y),x=p.x/half_.x;
 vec3 w=vec3(sin(p.y*8.3+p.z*6.1+1.3)*sin(p.z*3.7+p.y*2.),sin(p.x*6.7+p.z*5.3)*sin(p.z*8.9+.7),sin(p.x*7.9+p.y*6.7+2.1)*sin(p.x*3.1-1.));
 p.z-=sign(p.z)*k*e*e*e*.72*smoothstep(-.1,.5,p.y);p.x-=sign(p.x)*k*.13*smoothstep(.5,1.,abs(x));
 p.y+=k*(.20*e*e*sin(p.z*4.2+x*2.)-.10*smoothstep(1.05,1.5,p.y));
 return p+w*k*vec3(.075,.06,.085);}`;
/** Lost paint, soot, and a surface that catches light like crumpled sheet. */
export const CRUSH_FRAG = `
float crushN(vec3 p){vec3 q=p*vec3(5.,6.,5.);return .5+.25*sin(q.x*1.7+sin(q.z*2.3)*1.6)+.25*sin(q.z*1.9+q.y*2.7+sin(q.x*1.3)*1.4);}
vec3 crushCol(vec3 c,vec3 p,float k,float soot){float n=crushN(p)+.18*sin(p.x*61.+p.y*47.)*sin(p.z*53.);c=mix(c,vec3(.17,.165,.16),smoothstep(.78,.95,n*.55+k*.62)*step(.04,k));c*=1.-.42*k*smoothstep(.35,.8,n);return mix(c,vec3(.018,.016,.015)*(.6+n),soot*.86);}
// The outermost hand's breadth at the front and back is the bumper: it is gone once that end has had enough.
bool shedAt(vec3 p,float k,vec2 half_){return k>.5&&abs(p.z)>half_.y*.955&&p.y<.64;}
vec3 crushBump(vec3 p,float k){vec3 q=p*vec3(6.3,7.1,6.7);return vec3(sin(q.y*1.7+q.z*2.1),sin(q.z*2.3+q.x*1.9),sin(q.x*2.2+q.y*1.6+1.))*k*.42;}`;
/** Snow and dust that stick: low down, behind the wheels and on the tail, in patches. Gives x = snow, y = dust. */
export const CAKE_FRAG = `
vec2 cakeOn(vec3 p,vec2 c,vec2 half_){float n=crushN(p*1.7)*.6+crushN(p.zxy*4.3+2.)*.3+.1*sin(p.x*47.+p.y*39.)*sin(p.z*43.);float low=1.-smoothstep(.15,1.15,p.y),tail=smoothstep(.55,1.,p.z/half_.y)*(1.-smoothstep(.7,1.5,p.y)),top=smoothstep(1.15,1.4,p.y)*.35;float w=max(max(low,tail*1.05),top);
 return vec2(smoothstep(.62,.72,w*.62+n*.5+c.x*.34-.36)*step(.02,c.x),smoothstep(.25,1.1,w*.7+n*.5+c.y*.5-.45)*c.y);}`;

/** The bonnet of the player's car. uHood: where its hinge is (z, y), how high its lowest edge is, and half its width; uLift: how far it is open, 2 when it has gone. */
export const HOOD_VERT = `
uniform vec4 uHood;uniform float uLift;varying float vHood;
float hoodAt(vec3 p,vec2 half_){return uHood.w>0.?step(p.z,uHood.x)*smoothstep(uHood.z-.12,uHood.z+.06,p.y)*smoothstep(uHood.w*1.28,uHood.w*.7,abs(p.x))*smoothstep(-half_.y,-half_.y*.94,p.z):0.;}
vec3 hoodBy(vec3 p,float a){float c=cos(a),s=sin(a),y=p.y-uHood.y,z=p.z-uHood.x;return vec3(p.x,uHood.y+y*c-z*s,uHood.x+z*c+y*s);}`;
