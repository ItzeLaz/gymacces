import { body } from 'express-validator';
import { idParam } from './common.js';

// Consentimientos de un cliente (feature 006, contracts/api.md)

const versionField = () =>
  body('version')
    .isString()
    .withMessage('La versión del aviso es obligatoria.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 20 })
    .withMessage('La versión del aviso debe tener entre 1 y 20 caracteres.');

export const grantBiometricRules = [idParam(), versionField()];

export const revokeBiometricRules = [
  idParam(),
  body('motivo')
    .isString()
    .withMessage('El motivo debe tener entre 3 y 255 caracteres.')
    .bail()
    .trim()
    .isLength({ min: 3, max: 255 })
    .withMessage('El motivo debe tener entre 3 y 255 caracteres.'),
];

export const historyRules = [idParam()];

export const acceptNoticeRules = [versionField()];
