import { fromDoc } from '../utils/repositoryHelpers.js';
import ContactMessage from '../models/ContactMessage.js';

const create = async data => fromDoc(await ContactMessage.create(data));

export const contactRepository = {
  create,
};
