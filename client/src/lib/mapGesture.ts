import { WORLD_WIDTH, WORLD_HEIGHT } from '../data/map/worldGeography'
export const MAX_MAP_ZOOM = 128
export type MapView = { x:number; y:number; zoom:number }
export type GestureMeasure = { x:number; y:number; distance:number }
const clamp = (n:number,min:number,max:number) => Math.min(max,Math.max(min,n))
export function boundedMapView({x,y,zoom}:MapView):MapView {
  const z = clamp(zoom,1,MAX_MAP_ZOOM)
  return { zoom:z, x:clamp(x,WORLD_WIDTH/z/2,WORLD_WIDTH-WORLD_WIDTH/z/2), y:clamp(y,WORLD_HEIGHT/z/2,WORLD_HEIGHT-WORLD_HEIGHT/z/2) }
}
export function gestureView(start:GestureMeasure & {view:MapView}, current:GestureMeasure, rect:{left:number;top:number;width:number;height:number}, touch:boolean):MapView {
  if (!rect.width || !rect.height) return start.view
  const pinch = start.distance > 0 && current.distance > 0
  const zoom = clamp(pinch ? start.view.zoom * current.distance / start.distance : start.view.zoom === 1 && touch ? 1.5 : start.view.zoom,1,MAX_MAP_ZOOM)
  const scaleX = WORLD_WIDTH/rect.width, scaleY = WORLD_HEIGHT/rect.height
  const anchorX = start.view.x + (start.x-rect.left-rect.width/2)*scaleX/start.view.zoom
  const anchorY = start.view.y + (start.y-rect.top-rect.height/2)*scaleY/start.view.zoom
  return boundedMapView({zoom,x:anchorX-(current.x-rect.left-rect.width/2)*scaleX/zoom,y:anchorY-(current.y-rect.top-rect.height/2)*scaleY/zoom})
}
