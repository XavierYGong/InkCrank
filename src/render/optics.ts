import * as T from 'three'

/** One display transform for the assembled instrument.
 * Sample neighbouring depth in view space at two scales so the effect
 * stays in millimetres when the visitor zooms the lens. */
export function optics(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const scene = new T.Scene()
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const material = new T.ShaderMaterial({
    uniforms: {
      beauty: { value: target.texture },
      depths: { value: target.depthTexture },
      invSize: { value: new T.Vector2(1, 1) },
      projection: { value: new T.Vector4() },
      planes: { value: new T.Vector2() },
    },
    vertexShader: `
      varying vec2 st;
      void main() {
        st=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D beauty,depths;
      uniform vec2 invSize,planes;
      uniform vec4 projection;
      varying vec2 st;
      vec3 positionAt(vec2 uv) {
        float d=texture2D(depths,uv).r;
        float z=planes.x*planes.y/(planes.y+d*(planes.x-planes.y));
        return vec3((uv*2.-1.+projection.zw)*z/projection.xy,-z);
      }
      vec3 shortEdge(vec3 a,vec3 b) { return dot(a,a)<dot(b,b)?a:b; }
      float occlusion(vec2 uv) {
        vec3 p=positionAt(uv);
        vec2 dx=vec2(invSize.x,0.),dy=vec2(0.,invSize.y);
        vec3 ex=shortEdge(positionAt(uv+dx)-p,p-positionAt(uv-dx));
        vec3 ey=shortEdge(positionAt(uv+dy)-p,p-positionAt(uv-dy));
        vec3 n=normalize(cross(ex,ey));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
        vec2 dir=vec2(cos(noise*6.28318),sin(noise*6.28318));
        float blocked=0.;
        for(int j=0;j<20;j++) {
          float s=(float(j)+.75)/20.;
          float r=.12+14.*s*s;
          vec2 v=uv+dir*r*projection.xy/(-2.*p.z);
          vec3 diff=positionAt(v)-p;
          float dist2=dot(diff,diff);
          float falloff=max(0.,1.-dist2/330.);
          blocked+=max(0.,(dot(n,diff)-.06)*inversesqrt(.006+dist2)-.027)*falloff;
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        return exp(-3.4*blocked/20.);
      }
      void main() {
        vec4 rgba=texture2D(beauty,st);
        if(rgba.a<.001) { gl_FragColor=vec4(0.);return; }
        vec3 linearColor=rgba.rgb/rgba.a;
        if(rgba.a>.98 && texture2D(depths,st).r<1.) linearColor*=occlusion(st);
        gl_FragColor=vec4(linearColor,rgba.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=rgba.a;
      }`,
    depthTest: false,
    depthWrite: false,
  })
  const panel = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  panel.frustumCulled = false
  scene.add(panel)
  const size = new T.Vector2()
  function render(model: T.Scene, camera: T.PerspectiveCamera) {
    renderer.getDrawingBufferSize(size)
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y)
      material.uniforms.invSize.value.set(1 / size.x, 1 / size.y)
    }
    const p = camera.projectionMatrix.elements
    material.uniforms.projection.value.set(p[0], p[5], p[8], p[9])
    material.uniforms.planes.value.set(camera.near, camera.far)
    renderer.setRenderTarget(target)
    renderer.render(model, camera)
    renderer.setRenderTarget(null)
    renderer.render(scene, ortho)
  }
  return {
    render,
    dispose() {
      target.dispose()
      panel.geometry.dispose()
      material.dispose()
    },
  }
}
