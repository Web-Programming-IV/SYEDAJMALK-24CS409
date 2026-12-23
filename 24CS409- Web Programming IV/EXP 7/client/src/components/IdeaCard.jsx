function IdeaCard({ idea, hasVoted, onVote }) {
  const ideaId = idea._id || idea.id;

  return (
    <article className="idea-card">
      <div className={`idea-art ${idea.color}`}>
        <span>{idea.icon}</span>
      </div>

      <div className="idea-info">
        <div className="idea-meta">
          <span className="idea-category">{idea.category}</span>
          <span className={`idea-status status-${idea.status.toLowerCase()}`}>
            {idea.status}
          </span>
        </div>
        <h3>{idea.title}</h3>
        <p>{idea.description}</p>
        <div className="idea-footer">
          <span className="idea-author">By {idea.authorName || idea.author}</span>
          <button
            type="button"
            className={`vote-button ${hasVoted ? 'voted' : ''}`}
            onClick={() => onVote(ideaId)}
            disabled={hasVoted}
            aria-label={hasVoted ? `Voted for ${idea.title}` : `Vote for ${idea.title}`}
          >
            <span>{hasVoted ? '♥' : '♡'}</span>
            <span>{idea.votes} votes</span>
            {hasVoted && <span className="voted-tag">Voted</span>}
          </button>
        </div>
      </div>
    </article>
  );
}

export default IdeaCard;
