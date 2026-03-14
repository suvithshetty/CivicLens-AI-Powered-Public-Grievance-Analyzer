/**
 * Worker app: WorkerLayout + Worker in one. No Report/Community/Profile/Help — only Pending work & Work done.
 * Used so /worker never uses AppShell or nested Outlet.
 */
import WorkerLayout from '../components/WorkerLayout.jsx'
import Worker from './Worker.jsx'

export default function WorkerPage() {
  return (
    <WorkerLayout>
      <Worker />
    </WorkerLayout>
  )
}
