function ProjectCard({ project, membershipState, onViewDetails, onRequestJoin }) {
  const { isOwner, isMember, pendingReq } = membershipState;
  const memberCount = (project.members || []).length;

  return (
    <article className="project-card">
      <div className="project-card-top">
        <div className={`project-symbol symbol-${project.theme || 'pink'}`}>
          {project.icon || '✨'}
        </div>
        <span className="project-badge">{project.status}</span>
      </div>
      <h3>{project.title}</h3>
      <p className="project-desc">{project.description}</p>
      <div className="project-owner-line">
        Owner: <strong>{project.owner?.name || 'Member'}</strong>
      </div>
      <div className="project-meta-row">
        <span>
          {project.type} · {memberCount} {memberCount === 1 ? 'member' : 'members'}
        </span>
        <strong>{project.progress}%</strong>
      </div>
      <div className="progress-track">
        <div
          className={`progress-fill fill-${project.theme || 'pink'}`}
          style={{ width: `${project.progress}%` }}
        ></div>
      </div>
      <div className="project-card-actions">
        <button type="button" className="outline-button" onClick={() => onViewDetails(project)}>
          View Details
        </button>

        {!isOwner && !isMember && (
          pendingReq ? (
            <button type="button" className="pending-pill-btn" disabled>
              Request Pending
            </button>
          ) : (
            <button type="button" className="dark-pill-btn" onClick={() => onRequestJoin(project)}>
              Request to Join
            </button>
          )
        )}

        {!isOwner && isMember && <span className="joined-badge">Member ✓</span>}
      </div>
    </article>
  );
}

export default ProjectCard;
