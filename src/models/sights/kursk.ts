import {Model,glazed,lit} from './geometry.ts'
import {inscription} from './gorky-letters.ts'
import {shell,legend,sash,stone,light,smoke,ink,glass,sky,steel} from './rail-detail.ts'

const concrete=0xdad7ca,side=0xbcb9b1,metal=0xa7aeb0,blue=0x307da7

/** Стеклянный переход 96961039. Под ним проходят оба проезда к вокзалу.
 * На стороне «Атриума» опора находится в самом здании торгового центра. */
function crossing(m:Model){
  const n=19,d=47.54,w=4.94
  m.box(0,7.53,d/2,w,.69,d,steel)
  m.box(0,8.19,d/2,w+.03,1.31,d,concrete)
  for(const s of [-1,1]){
    const f=m.at(s*w/2,0,d/2,s*Math.PI*.5)
    f.panel(0,9.49,0,d,1.77,glazed(glass))
    f.box(0,9.34,.04,d,.15,.23,metal)
    f.box(0,11.23,.04,d,.12,.19,metal)
    for(let i=0;i<=n;i++)f.box(d*(i/n-.5),9.48,.04,.127,1.81,.18,metal)
  }
  for(let i=0;i<8;i++){
    const u=i*Math.PI/8,v=(i+1)*Math.PI/8
    const a=-w*.5*Math.cos(u),y=11.26+Math.sin(u)*1.44
    const b=-w*.5*Math.cos(v),h=11.26+Math.sin(v)*1.44
    m.face(glazed(sky),[a,y,0],[a,y,d],[b,h,d],[b,h,0])
    for(let j=0;j<=n;j++)m.beam([a,y,d*j/n],[b,h,d*j/n],.094,metal)
  }
  m.box(0,7.51,-.14,10.22,.65,4.52,metal)
  for(const s of [-1,1]){
    m.box(s*4.33,.17,-1,.42,7.43,.47,steel)
    m.box(s*5,8,0,.146,1.27,4.6,metal)
    m.box(s*3.59,8.18,2.1,2.79,1.03,.22,concrete)
  }
  for(const z of [-3.65,0]){
    const up=z===0
    const x0=up?-4.21:4.21,x1=-x0
    const y=up?8.12:4.27
    m.beam([x0,y-.21,z],[x1,y-4.1,z],.41,concrete,2.41)
    for(const q of [-1,1]){
      m.beam([x0,y+1,z+q*1.1],[x1,y-2.85,z+q*1.1],.11,metal)
      for(let i=0;i<=10;i++)m.box(x0+(x1-x0)*i/10,y-.385*i-.11,z+q*1.1,.068,1.16,.077,metal)
    }
  }
  m.box(4.21,3.98,-1.69,2.71,.32,5.97,concrete)
}

function fold(m:Model,x:number,w:number){
  const z=41.37
  const p=[[0,17.14],[.24,17.14],[.49,14.99],[.75,14.99],[1,17.14]]
  for(let i=0;i<4;i++){
    const a=x+w*p[i][0],y=p[i][1],b=x+w*p[i+1][0],h=p[i+1][1]
    m.face(concrete,[a,y,-3],[a,y,z],[b,h,z],[b,h,-3])
    m.face(side,[a,y-.16,-3],[b,h-.16,-3],[b,h-.16,z],[a,y-.16,z])
    m.face(light,[a,y-.16,z],[b,h-.16,z],[b,h,z],[a,y,z])
  }
}

function older(m:Model){
  m.box(0,12.4,-5.64,55,5.68,11.52,stone)
  m.box(0,17.92,-5.58,55.62,.59,12.41,light)
  m.taper(0,18.48,-5.57,55.44,2.69,12.34,48,1.68,steel)
  for(let i=-6;i<=6;i++){
    const x=i*4.08
    m.box(x-2.04,.5,.28,.59,17.52,.68,light)
    sash(m,x,1.07,2.82,6.45,true,3,light,.41)
    sash(m,x,8.83,2.61,7.55,true,3,light,.41)
  }
  m.box(0,7.94,.39,55.43,.42,1.11,light)
  m.face(stone,[-11.46,18.41,.7],[11.46,18.41,.7],[0,21.84,.7])
  for(const s of [-1,1])m.beam([s*11.74,18.48,.71],[0,21.96,.71],.57,light,.78)
}

function entranceSign(m:Model,w:number){
  const white=lit(0xe9eee9)
  m.box(0,0,-.55,w,.66,1.1,0x373b3f,steel)
  m.panel(0,.02,.021,2.87,.62,lit(0xa41925))
  const digit=m.at(-2.24,.13,.037)
  digit.panel(0,0,0,.196,.052,white)
  digit.panel(0,.052,0,.066,.344,white)
  digit.face(white,[-.161,.288,0],[-.122,.239,0],[-.033,.314,0],[-.033,.396,0])
  inscription(m.at(.235,.202,.047),'ВХОД',1.47,.247,white)
  m.panel(-.883,.158,.047,.054,.184,white)
  m.face(white,[-1.047,.342,.047],[-.719,.342,.047],[-.883,.533,.047])

  const train=m.at(2.24,.17,.037)
  train.panel(0,.036,0,.344,.126,white)
  train.panel(0,.296,0,.344,.06,white)
  for(const s of [-1,1]){
    train.panel(s*.149,.162,0,.046,.134,white)
    train.panel(s*.096,.081,.012,.046,.043,ink)
    const a=s*.116,b=s*.183
    train.face(white,[b-.033,-.046,0],[b+.033,-.046,0],[a+.033,.036,0],[a-.033,.036,0])
  }
}

// Вход № 1 к северу от перехода к «Атриуму». Ноль по Y здесь у порога.
function firstEntrance(m:Model,w:number){
  const frame=0xb2bcbd,edge=0x657174
  const step=(2*w-.72)/3,leaf=(step-.09)/2,pane=leaf-.135
  // Три пары створок в нише между несущими стойками витража.
  m.panel(0,-.07,-.158,2*w-.18,2.23,ink)
  m.box(0,-.08,-.01,3*step,.109,.3,steel,frame)
  for(const s of [-1,1]){
    const jamb=s*(w-.23)
    m.box(jamb,-.08,.044,.26,2.22,.39,edge)
    m.panel(jamb,.032,.26,.193,2.04,0x97b1b3)
    // Защитные полосы на двух соседних секциях с каждой стороны.
    for(const y of [.16,.34,1.02])m.panel(s*2*w,y,.164,2*w-.2,y<1?.068:.105,metal)
  }
  // У притвора створки выступают на сантиметр. Граница ночной
  // подсветки витража не разрезает стекло крайней двери пополам.
  const angle=Math.atan2(.01,leaf)
  for(let i=-1;i<=1;i++){
    const pair=m.at(i*step,0,-.135)
    for(const s of [-1,1]){
      const door=pair.at(s*leaf/2,0,0,s*angle)
      door.panel(0,.135,0,pane,.64,glazed(0x253843))
      door.panel(0,1.01,0,pane,1.001,glazed(glass))
      for(const k of [-1,1])door.box(k*(pane/2+.029),.032,.013,.058,2.06,.052,frame)
      door.panel(0,.029,.039,pane,.106,frame)
      door.panel(0,.775,.039,pane,.235,frame)
      door.panel(0,2.011,.039,pane,.081,frame)
      for(const y of [.18,.36])door.panel(0,y,.039,pane,.069,frame)
      door.box(-s*.024,.836,.078,leaf*.63,.093,.08,edge,light)
      door.panel(0,1.918,.018,pane*.73,.028,lit(0xaf9c7f))
    }
    m.box(i*step,2.188,.56,step*.76,.053,.132,lit(0xffdfac))
  }
  entranceSign(m.at(0,2.24,.936),2*w+.53)
}

export function kursky(){
  const m=new Model()
  shell(m,'kurskRail',14.87,stone,smoke,3,(x,z)=>z>31||z< -31&&Math.abs(x+16)<29)
  const f=m.at(10.73,0,32.49)
  // 196,9 м по контуру. Несущие стойки идут через две ячейки витража.
  const length=196.92,n=68,w=length/n
  // Стойка между двумя секциями входа заканчивается внутри короба.
  const entrancePost=21
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*w
    const doorway=i===entrancePost-1||i===entrancePost
    for(let k=doorway?1:0;k<6;k++){
      const c=(i*17+k*5)%9
      f.panel(x,.01+k*2.49,.117,w,2.49,c===2?0x516374:glazed(c<3?0x426674:k>2?0x5d7882:0x344452))
      if(!k&&Math.abs(x%36)<4.51){
        sash(f,x,-.08,w-.34,3.15,false,2,metal,.28)
        f.panel(x,3.26,.45,w-.19,.34,lit(blue))
      }
    }
    const bottom=i===entrancePost?3.21:-.51
    f.box(x-w*.5,bottom,.196,i%2?.099:.197,15.03-bottom,i%2?.21:.51,i%2?steel:metal)
    fold(m,10.73+x-w*.5,w)
    if(i%2===0)m.box(10.73+x,14.68,37.04,1.06,.08,.28,lit(0xffe6bc))
  }
  firstEntrance(f.at((entrancePost-n/2)*w,.38,0),w)
  for(let k=0;k<7;k++)f.box(0,k*2.49,.159,length,.135,.21,metal)
  f.box(0,4.15,.42,length,.34,1.02,metal)
  const letters=m.at(0,18.91,41.28)
  legend(letters,'КУРСКИЙ ВОКЗАЛ',62.8,3.12,blue)
  for(const y of [-1.46,-.39])letters.box(0,y,-.37,63.14,.167,.41,steel)
  for(let i=-10;i<=10;i++){
    const x=i*3.08
    letters.beam([x,-3.96,-1.56],[x,1.84,-.23],.147,steel)
    if(i<10)letters.beam([x,-1.44,-.37],[x+3.08,-.42,-.37],.124,steel)
  }
  crossing(m.at(-3.87,0,38.82,.0042))
  older(m.at(-16.73,0,-32.44,Math.PI))
  return m.finish('Курский вокзал')
}
