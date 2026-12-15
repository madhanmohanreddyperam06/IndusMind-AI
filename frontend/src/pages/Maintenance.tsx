import React from 'react';
import { WorkspaceRecordsView } from '../components/WorkspaceRecordsView';

const Maintenance: React.FC = () => {
  return (
    <WorkspaceRecordsView
      report="maintenance"
      title="Maintenance Intelligence"
      subtitle="Extracted equipment, components, failures, root causes, inspections, and work orders."
      emptyHint="Upload industrial manuals or maintenance logs in Documents and run Prepare AI to populate maintenance intelligence."
    />
  );
};

export default Maintenance;
