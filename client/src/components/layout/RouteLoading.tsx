import Loading from '../ui/Loading'
import { routeSkeleton } from '../../lib/routeSkeleton'

export default function RouteLoading({ pathname }: { pathname: string }) {
  return <Loading variant={routeSkeleton(pathname)} label="Loading page" />
}
