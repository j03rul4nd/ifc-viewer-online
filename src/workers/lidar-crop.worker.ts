// Crops official LiDAR tiles around the model off the main thread.
import { runLidarCrop, type CropRequest } from '../lib/pointcloud/providers/lidar-crop-run'

let stop = false
self.onmessage = async (ev: MessageEvent<{ type: 'crop'; req: CropRequest } | { type: 'cancel' }>) => {
  if (ev.data.type === 'cancel') { stop = true; return }
  stop = false
  try {
    const res = await runLidarCrop(ev.data.req, (fraction) => self.postMessage({ type: 'progress', fraction }), () => stop)
    ;(self as unknown as Worker).postMessage({ type: 'done', res }, [res.las])
  } catch (e) {
    self.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
