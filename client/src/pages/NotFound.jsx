import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, EmptyState } from '../components/ui/index.js';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app p-6">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="That page does not exist or was moved."
        action={<Link to="/dashboard"><Button>Back to dashboard</Button></Link>}
      />
    </div>
  );
}
