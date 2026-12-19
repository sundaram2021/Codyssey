import Examples from "../../components/Examples"
import { showcase, studioOrigin } from "../../lib/hosting"

export default function Gallery() {
  return <Examples demo={showcase() && !studioOrigin()} />
}
