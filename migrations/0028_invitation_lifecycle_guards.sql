-- Enforce invitation lifecycle transitions in the database, including expiry.
-- Terminal states are immutable; expired invitations cannot be accepted.
CREATE TRIGGER organization_invitation_lifecycle_guard
BEFORE UPDATE OF status ON organization_invitations
FOR EACH ROW
WHEN
  (OLD.status <> 'pending' AND NEW.status <> OLD.status)
  OR (OLD.status = 'pending' AND NEW.status = 'accepted' AND OLD.expires_at <= unixepoch('now'))
  OR (OLD.status = 'pending' AND NEW.status = 'expired' AND OLD.expires_at > unixepoch('now'))
BEGIN
  SELECT RAISE(ABORT, 'invalid organization invitation lifecycle transition');
END;

CREATE TRIGGER community_invitation_lifecycle_guard
BEFORE UPDATE OF status ON community_invitations
FOR EACH ROW
WHEN
  (OLD.status <> 'pending' AND NEW.status <> OLD.status)
  OR (OLD.status = 'pending' AND NEW.status = 'accepted' AND OLD.expires_at <= unixepoch('now'))
  OR (OLD.status = 'pending' AND NEW.status = 'expired' AND OLD.expires_at > unixepoch('now'))
BEGIN
  SELECT RAISE(ABORT, 'invalid community invitation lifecycle transition');
END;
