export const SMS_PERMISSIONS = [
  { code: 'sms.senders.read', name: 'View SMS senders', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.senders.manage', name: 'Manage SMS senders', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.patterns.read', name: 'View SMS patterns', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.patterns.sync', name: 'Sync SMS patterns', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.events.read', name: 'View SMS bindings', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.events.manage', name: 'Manage SMS bindings', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.logs.read', name: 'View SMS logs', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
] as const;
