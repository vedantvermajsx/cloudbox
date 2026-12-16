export const held = userId => ({ ...(userId && { userId }), state: { $ne: 'done' } });
