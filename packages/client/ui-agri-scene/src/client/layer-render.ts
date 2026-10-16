/**
 * Cesium rendering for GeoJSON overlay layers. Drives the real Cesium Viewer
 * through the same duck-typed surfaces ScenePanel already relies on, so unit
 * tests can drive it with a fake viewer/cesium. The layer entity-id registry
 * lives here: it maps layerId → entity ids so visibility and re-renders stay
 * in sync with the store's `layers` record.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/layer-render
 */
import { featureSpecs, layerStyle } from './layer-util.ts'

/** Minimal Entity surface the renderer mutates. */
export interface EntityLike {
  readonly id?: string
  show?: boolean
}

/** The `viewer.entities` collection surface. */
export interface EntitiesLike {
  getById(id: string): EntityLike | undefined
  add(options: Record<string, unknown>): EntityLike
  remove(entity: EntityLike): boolean
}

/** The viewer surface the renderer needs. */
export interface ViewerLike {
  readonly entities: EntitiesLike
}

/** The subset of the global Cesium namespace the renderer uses. */
export interface CesiumLike {
  readonly Cartesian3: { fromDegreesArray: (lonLat: readonly number[]) => unknown }
  readonly Color: { fromCssColorString(color: string): unknown; WHITE: unknown }
  readonly LabelStyle: { FILL_AND_OUTLINE: unknown }
}

/** layerId → entity ids created for that layer. */
export type LayerRegistry = Map<string, string[]>

/**
 * Draw one layer's polygons. Existing entities for the layer are replaced, so
 * repeated render_geojson calls never duplicate geometry.
 * @param viewer - the Cesium viewer.
 * @param cesium - the global Cesium namespace.
 * @param layerId - the layer being drawn.
 * @param featureCollection - wire payload from the store's datasets.
 * @param visible - initial entity visibility.
 * @param registry - layer entity-id registry to update in place.
 */
export function renderGeoJsonLayer(
  viewer: ViewerLike,
  cesium: CesiumLike,
  layerId: string,
  featureCollection: unknown,
  visible: boolean,
  registry: LayerRegistry,
): void {
  removeLayerEntities(viewer, layerId, registry)
  const { fill, outline } = layerStyle(layerId)
  const entityIds: string[] = []
  for (const spec of featureSpecs(layerId, featureCollection)) {
    entityIds.push(spec.entityId)
    viewer.entities.add({
      id: spec.entityId,
      show: visible,
      polygon: {
        hierarchy: cesium.Cartesian3.fromDegreesArray(spec.ring.flat()),
        material: cesium.Color.fromCssColorString(fill),
        outline: true,
        outlineColor: cesium.Color.fromCssColorString(outline),
        height: 0,
      },
      ...(spec.name === undefined ? {} : {
        label: {
          text: spec.name,
          font: '12px sans-serif',
          fillColor: cesium.Color.WHITE,
          outlineColor: cesium.Color.fromCssColorString('#222222'),
          outlineWidth: 2,
          style: cesium.LabelStyle.FILL_AND_OUTLINE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      }),
    })
  }
  registry.set(layerId, entityIds)
}

/**
 * Toggle the visibility of one layer's entities. Unknown or already-clear
 * layers are a no-op.
 * @param viewer - the Cesium viewer.
 * @param layerId - the layer to mutate.
 * @param visible - new show state.
 * @param registry - layer entity-id registry.
 */
export function applyLayerVisibility(
  viewer: ViewerLike,
  layerId: string,
  visible: boolean,
  registry: LayerRegistry,
): void {
  for (const entityId of registry.get(layerId) ?? []) {
    const entity = viewer.entities.getById(entityId)
    if (entity === undefined) continue
    entity.show = visible
  }
}

/**
 * Remove one layer's entities from the scene and unregister it. idempotent for
 * unknown layers.
 * @param viewer - the Cesium viewer.
 * @param layerId - the layer to clear.
 * @param registry - layer entity-id registry to update in place.
 */
export function removeLayerEntities(
  viewer: ViewerLike,
  layerId: string,
  registry: LayerRegistry,
): void {
  for (const entityId of registry.get(layerId) ?? []) {
    const entity = viewer.entities.getById(entityId)
    if (entity !== undefined) viewer.entities.remove(entity)
  }
  registry.delete(layerId)
}
