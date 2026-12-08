import type { Access, FieldAccess, PayloadRequest } from 'payload'

export const cms = (req: PayloadRequest) => req.user?.collection === 'admins'
export const operator = (req: PayloadRequest) =>
  req.user?.collection === 'users' && req.user.status === 'active'
export const administrator = (req: PayloadRequest) =>
  cms(req) || (operator(req) && req.user?.collection === 'users' && req.user.role === 'ADMIN')
export const writer = (req: PayloadRequest) =>
  cms(req) || (operator(req) && req.user?.collection === 'users' && req.user.role !== 'AUDITOR')
export const socRead: Access = ({ req }) => cms(req) || operator(req)
export const socWrite: Access = ({ req }) => writer(req)
export const adminWrite: Access = ({ req }) => administrator(req)
export const adminField: FieldAccess = ({ req }) => administrator(req)
