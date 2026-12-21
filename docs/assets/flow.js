// Ink appears only along the pointer path. The canvas stays clear while idle.
(() => {
  const canvas = document.querySelector('.flow')
  const paint = canvas.getContext('2d')
  if (!paint) return
  const hero = canvas.parentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const { sin, exp, min, max, PI } = Math
  let width, height, previous, fluid
  let last = 0, frame = 0, visible = false

  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    previous = null
    fluid = null
    paint.clearRect(0, 0, canvas.width, canvas.height)
  }

  function resize() {
    const rect = hero.getBoundingClientRect()
    canvas.style.setProperty('--bleed', Math.floor(rect.left) + 'px')
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w===width && h===height) return
    width = w
    height = h
    reset()
  }

  // Velocity lives on a coarser grid than the ink. Units are grid cells
  // and seconds. Use the same solver on touch devices and desktops.
  function liquid(w,h) {
    const nx = Math.ceil(w / Math.max(4, w/230, h/88))
    const cell = w / nx
    const ny = Math.ceil(h/cell)
    const n = nx*ny
    const make = (length=n) => new Float32Array(length)
    const u=make(), v=make(), nextU=make(), nextV=make()
    const divergence=make(), pressure=make(), curl=make()
    const iw=canvas.width=2*nx, ih=canvas.height=2*ny
    const pixels=paint.createImageData(iw,ih)
    let blue=make(iw*ih), mint=make(iw*ih)
    let nextBlue=make(iw*ih), nextMint=make(iw*ih)
    let remaining=0

    // Spread the impulse along the entire stroke, even for sparse events.
    function stroke(from,to,pressed) {
      const dx=(to.x-from.x)/cell, dy=(to.y-from.y)/cell
      const distance=Math.hypot(dx,dy)
      if (!distance) return
      const radius=min(32,max(18,h*.06))/cell
      const steps=max(1,Math.ceil(distance/radius))
      const amount=min(1,distance/steps/(radius*.75))
      const push=(pressed?11:6)/steps
      const color=(pressed ? .60 : .34)*amount
      const hue=.5+.5*sin(performance.now()*.003+to.x/w*8+(pressed ? PI : 0))
      for(let s=0;s<steps;s++) {
        const x=from.x/cell+dx*(s+.5)/steps
        const y=from.y/cell+dy*(s+.5)/steps
        const reach=radius*2.5
        for(let j=max(1,Math.floor(y-reach));j<min(ny-1,y+reach);j++){
          for(let i=max(1,Math.floor(x-reach));i<min(nx-1,x+reach);i++){
            const id=j*nx+i
            const falloff=exp(-((i-x)**2+(j-y)**2)/(radius*radius))
            u[id]+=dx*push*falloff
            v[id]+=dy*push*falloff
          }
        }
        for(let j=max(0,Math.floor(2*(y-reach)));j<min(ih,2*(y+reach));j++){
          for(let i=max(0,Math.floor(2*(x-reach)));i<min(iw,2*(x+reach));i++){
            const id=j*iw+i
            const q=((i*.5-x)**2+(j*.5-y)**2)/(radius*radius)
            const d=color*exp(-q*.86)
            blue[id]+=d*(1-hue-blue[id])
            mint[id]+=d*(hue-mint[id])
          }
        }
      }
      remaining=8
    }

    // Sample the upstream position with bilinear interpolation.
    function read(a,k,r,fx,fy) {
      return (1-fy)*(a[k]*(1-fx)+a[k+1]*fx)+fy*(a[k+r]*(1-fx)+a[k+r+1]*fx)
    }
    function advect(dt){
      const drag=exp(-.57*dt)
      for(let j=1;j<ny-1;j++) for(let i=1;i<nx-1;i++){
        const id=j*nx+i
        const x=min(nx-1.001,max(0,i-dt*u[id]))
        const y=min(ny-1.001,max(0,j-dt*v[id]))
        const k=(y|0)*nx+(x|0), fx=x%1, fy=y%1
        nextU[id]=read(u,k,nx,fx,fy)*drag
        nextV[id]=read(v,k,nx,fx,fy)*drag
      }
      // Restore small rotating structures lost to grid interpolation.
      for(let k=nx+1;k<n-nx-1;k++){
        curl[k]=.5*(nextV[k+1]-nextV[k-1]-nextU[k+nx]+nextU[k-nx])
      }
      for(let j=1;j<ny-1;j++) for(let i=1;i<nx-1;i++){
        const k=j*nx+i
        const a=Math.abs(curl[k+1])-Math.abs(curl[k-1])
        const b=Math.abs(curl[k+nx])-Math.abs(curl[k-nx])
        const spin=dt*3*curl[k]/(Math.sqrt(a*a+b*b)+.001)
        u[k]=nextU[k]+b*spin
        v[k]=nextV[k]-a*spin
      }
    }

    // Solve for pressure, then remove divergence so the ink rolls around
    // a moving pointer rather than accumulating in a line underneath it.
    function project(){
      for(let k=nx;k<n-nx;k++){
        divergence[k]=.5*(u[k+1]-u[k-1]+v[k+nx]-v[k-nx])
      }
      for(let pass=0;pass<12;pass++){
        for(let j=1;j<ny-1;j++) for(let k=j*nx+1;k<(j+1)*nx-1;k++){
          const average=.25*(pressure[k-1]+pressure[k+1]+pressure[k-nx]+pressure[k+nx]-divergence[k])
          pressure[k]+=1.35*(average-pressure[k])
        }
      }
      for(let j=1;j<ny-1;j++) for(let k=j*nx+1;k<(j+1)*nx-1;k++){
        u[k]-=.5*(pressure[k+1]-pressure[k-1])
        v[k]-=.5*(pressure[k+nx]-pressure[k-nx])
      }
    }

    function advance(dt){
      remaining=max(0,remaining-dt)
      if (!remaining) return false
      advect(dt)
      project()
      const keep=exp(-.52*dt)
      for(let j=0;j<ih;j++) for(let i=0;i<iw;i++){
        const id=j*iw+i
        const p=min(ny-2,j>>1)*nx+min(nx-2,i>>1)
        const ax=(i&1)*.5, ay=(j&1)*.5
        const x=min(iw-1.001,max(0,i-2*dt*read(u,p,nx,ax,ay)))
        const y=min(ih-1.001,max(0,j-2*dt*read(v,p,nx,ax,ay)))
        const k=(y|0)*iw+(x|0), fx=x%1, fy=y%1
        const b=nextBlue[id]=read(blue,k,iw,fx,fy)*keep
        const m=nextMint[id]=read(mint,k,iw,fx,fy)*keep
        const density=b+m
        const hue=density ? m/density : 0
        pixels.data[id*4]=100-30*hue
        pixels.data[id*4+1]=127+88*hue
        pixels.data[id*4+2]=255-23*hue
        pixels.data[id*4+3]=255*density*min(1,remaining)
      }
      ;[blue,nextBlue]=[nextBlue,blue]
      ;[mint,nextMint]=[nextMint,mint]
      paint.putImageData(pixels,0,0)
      return true
    }
    return {stroke,advance}
  }

  function tick(now) {
    if (now-last>=15) {
      const dt=min(.05,(now-last)/1000)
      last=now
      if (!fluid.advance(dt)) {
        reset()
        return
      }
    }
    frame=requestAnimationFrame(tick)
  }

  function stir(e) {
    if (!visible || document.hidden || reduced.matches || !e.isPrimary) return
    const rect=canvas.getBoundingClientRect()
    const x=e.clientX-rect.left, y=e.clientY-rect.top
    if(x<0 || x>=width || y<0 || y>=height){
      previous=null
      return
    }

    let from=previous
    const point=previous={x,y}
    if(e.type==='pointerdown'){
      if(e.pointerType!=='touch') return
      // Taps leave a small eddy without capturing the scroll gesture.
      const r=min(13,height*.04)
      from={x:x-r,y:y+r}
    } else if(!from){
      // Limit the first stroke to the entry point, even after a large jump.
      const length=Math.hypot(e.movementX,e.movementY)
      if(!length) return
      const scale=min(1,12/length)
      from={x:x-e.movementX*scale,y:y-e.movementY*scale}
    }
    if(from.x===x && from.y===y) return
    fluid ??= liquid(width,height)
    fluid.stroke(from,point,e.buttons>0)
    if (!frame) {
      last=performance.now()
      frame=requestAnimationFrame(tick)
    }
  }

  window.addEventListener('resize',resize)
  new ResizeObserver(resize).observe(hero)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(!visible) reset()
  }).observe(hero)
  reduced.addEventListener('change',reset)
  document.addEventListener('visibilitychange',reset)
  for(const event of ['pointerdown','pointermove']) window.addEventListener(event,stir,{passive:true})
  for(const event of ['pointerleave','pointercancel','pointerup']) document.addEventListener(event,()=>{previous=null})
  resize()
})()
