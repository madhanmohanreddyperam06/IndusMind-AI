import React from 'react';
import { WorkspaceRecordsView } from '../components/WorkspaceRecordsView';

const Compliance: React.FC = () => {
  return (
    <WorkspaceRecordsView
      report="compliance"
      title="Compliance & Safety"
      subtitle="Extracted regulations, engineering standards, safety directives, risks, and quality requirements."
      emptyHint="Upload compliance, SOP, or safety documents in Documents and run Prepare AI to populate compliance tracking."
    />
  );
};

export default Compliance;
