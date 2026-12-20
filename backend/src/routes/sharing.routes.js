import { Router } from 'express';
import { deleteLink, getLinks, getSharedAsset } from '../controllers/sharing.controller.js';

export const shared = Router().get('/:key', getSharedAsset);
export const links = Router().get('/', getLinks).delete('/:id', deleteLink);
