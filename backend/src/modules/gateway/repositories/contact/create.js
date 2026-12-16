import { fromDoc } from '../../../../shared/repository/helpers.js';
import ContactMessage from '../../models/ContactMessage.js';

export const create = async data => fromDoc(await ContactMessage.create(data));
