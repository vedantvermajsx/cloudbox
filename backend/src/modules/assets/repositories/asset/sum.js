export const sum = field => [{ $group: { _id: null, n: { $sum: field } } }];
