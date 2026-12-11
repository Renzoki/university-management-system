import { SetMetadata } from '@nestjs/common';

export const PUBLIC = 'isPublic';
export const ROLES = 'roles';
export type Role = 'STUDENT' | 'FACULTY' | 'ADMIN';

/** Explicitly public route. Every other route is denied unless it declares roles. */
export const Public = () => SetMetadata(PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
export const Authenticated = () => Roles('STUDENT', 'FACULTY', 'ADMIN');
