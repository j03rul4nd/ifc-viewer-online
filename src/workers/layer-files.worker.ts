// Reads GeoPackage, Shapefile, CityJSON and CityGML off the main thread.
import { readContainers, type NamedBytes } from '../lib/layers/formats/read'

self.onmessage = (e: MessageEvent<{ files: NamedBytes[] }>) => {
  self.postMessage({ results: readContainers(e.data.files) })
}
