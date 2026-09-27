-- Local-first: dedicated role with no application table grants.
CREATE ROLE movievault_realtime NOLOGIN NOINHERIT;
GRANT movievault_realtime TO authenticator;
GRANT USAGE ON SCHEMA realtime TO movievault_realtime;
GRANT SELECT ON realtime.messages TO movievault_realtime;
CREATE POLICY movievault_receive_own_invalidations ON realtime.messages
FOR SELECT TO movievault_realtime
USING (
  extension = 'broadcast'
  AND (SELECT realtime.topic()) = (SELECT auth.jwt() ->> 'topic')
  AND (SELECT auth.jwt() ->> 'sub') IS NOT NULL
);
-- No INSERT policy: clients cannot publish, spoof presence or forge updates.
