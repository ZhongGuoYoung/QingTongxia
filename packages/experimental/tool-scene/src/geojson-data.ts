/**
 * Single source of truth for the Qingtongxia demo GeoJSON layers. The
 * `scene_control` tool reads from here and ships the FeatureCollections to the
 * browser through `datasets`; the Cesium panel never hardcodes parcel or risk
 * geometry.
 *
 * Swap point for a real land / risk GIS feed: replace the two entries of
 * {@link GEOJSON_LAYERS} with data from an actual service. The wire shape
 * ({@link GeoFeatureCollection}) is the contract `layer-util.ts` already parses,
 * so no client-side change is needed behind it.
 *
 * @module @deepseek-ai/dsh-experimental-tool-scene/geojson-data
 */

/** A GeoJSON FeatureCollection as emitted over the wire (lossless JSON). */
export interface GeoFeatureCollection {
  readonly type: 'FeatureCollection'
  readonly features: readonly GeoFeature[]
}

/** One GeoJSON feature; only Polygon geometry is rendered today. */
export interface GeoFeature {
  readonly type: 'Feature'
  readonly properties: Readonly<{ name: string; type: string }>
  readonly geometry: PolygonGeometry
}

/** Polygon geometry; the first ring is the outer boundary. */
export interface PolygonGeometry {
  readonly type: 'Polygon'
  /** Closed `[lon, lat]` rings (the first ring is the outer boundary). */
  readonly coordinates: readonly (readonly (readonly [number, number])[])[]
}

/** One renderable layer: id, display name, and its feature collection. */
export interface GeoJsonLayer {
  readonly layerId: string
  readonly name: string
  readonly featureCollection: GeoFeatureCollection
}

/** One `[lon, lat]` vertex of a ring. */
type Vertex = readonly [number, number]

/**
 * Close a polygon ring through the given vertices, in the order given.
 *
 * Any vertex count works: parcels are quads, risk zones are the irregular
 * contours a hazard model actually returns. Nothing here constrains a ring to
 * be axis-aligned — a bounding box reads as a placeholder on the map, and the
 * Cesium renderer takes whatever closed ring it is handed.
 *
 * @param vertices - three or more corners, in winding order.
 * @returns the ring, with the first vertex repeated at the end.
 */
function ring(...vertices: readonly [Vertex, ...Vertex[]]): readonly Vertex[] {
  const [first] = vertices
  return [...vertices, first]
}

/** Layer catalog the scene_control tool serves. */
export const GEOJSON_LAYERS: Readonly<Record<string, GeoJsonLayer>> = {
  parcels: {
    layerId: 'parcels',
    name: '农田地块',
    featureCollection: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: '地块A', type: 'parcel' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring(
              [106.426229065175079, 38.533075484922861],
              [106.426355913756908, 38.53344627308514],
              [106.426795005001722, 38.533563364083754],
              [106.427946399821437, 38.533660939915933],
              [106.428922158143237, 38.533787788497769],
              [106.429897916465038, 38.533865849163512],
              [106.430278462210538, 38.533758515748119],
              [106.430805371704309, 38.533885364329947],
              [106.431546948028867, 38.534012212911783],
              [106.431771372442881, 38.533885364329947],
              [106.433020343094782, 38.534051243244662],
              [106.433020343094782, 38.53379754608099],
              [106.432844706596867, 38.533426757918711],
              [106.432737373181467, 38.533231606254347],
              [106.43264955493251, 38.532558333012311],
              [106.432503191184239, 38.531865544603832],
              [106.432278766770224, 38.531797241521303],
              [106.432151918188396, 38.531943605269575],
              [106.432112887855524, 38.533543848917326],
              [106.431859190691853, 38.533504818584454],
              [106.431654281444267, 38.532675424010925],
              [106.431595735944967, 38.532216817599682],
              [106.431585978361753, 38.531904574936704],
              [106.431117614367281, 38.532109484184282],
              [106.430522401790981, 38.532372938931168],
              [106.429780825466423, 38.532636393678054],
              [106.429312461471952, 38.53268518159414],
              [106.428883127810366, 38.532724211927011],
              [106.428502582064866, 38.532636393678054],
              [106.42802446048718, 38.532597363345182],
              [106.427653672324908, 38.532587605761961],
              [106.427282884162622, 38.532626636094832],
              [106.426970641499651, 38.532646151261268],
              [106.426658398836665, 38.532733969510232],
              [106.426424216839436, 38.532919363591375],
              [106.426287610674393, 38.532997424257118],
              [106.426209550008636, 38.533095000089297],
            )],
          },
        },
        {
          type: 'Feature',
          properties: { name: '地块B', type: 'parcel' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring(
              [106.487418869534963, 38.565314539874969],
              [106.487574990866449, 38.560396717933109],
              [106.496649543259167, 38.560338172433802],
              [106.496610512926296, 38.563772841726532],
              [106.492853843387394, 38.564509539259483],
              [106.492053721563508, 38.56465102421614],
              [106.491804903191451, 38.564943751712683],
              [106.491443872612393, 38.564973024462333],
            )],
          },
        },
        {
          type: 'Feature',
          properties: { name: '地块C', type: 'parcel' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring([105.874, 37.843], [105.893, 37.839], [105.897, 37.857], [105.878, 37.862])],
          },
        },
        {
          type: 'Feature',
          properties: { name: '地块D', type: 'parcel' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring([105.894, 37.993], [105.918, 37.988], [105.922, 38.012], [105.898, 38.017])],
          },
        },
      ],
    },
  },
  risk_zone: {
    layerId: 'risk_zone',
    name: '风险区域',
    featureCollection: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: '大风风险区', type: 'risk' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring(
              [105.884, 37.992],
              [105.902, 37.985],
              [105.917, 37.994],
              [105.913, 38.009],
              [105.898, 38.021],
              [105.887, 38.012],
            )],
          },
        },
        {
          type: 'Feature',
          properties: { name: '高温风险区', type: 'risk' },
          geometry: {
            type: 'Polygon',
            coordinates: [ring(
              [105.943, 37.885],
              [105.958, 37.877],
              [105.971, 37.884],
              [105.966, 37.896],
              [105.949, 37.899],
            )],
          },
        },
      ],
    },
  },
}
