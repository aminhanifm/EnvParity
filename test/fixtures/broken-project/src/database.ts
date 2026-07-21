export const databaseUrl = process.env.DATABASE_URL;
export const dynamicValue = process.env[getVariableName()];

declare function getVariableName(): string;
