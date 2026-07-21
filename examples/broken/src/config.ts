export const databaseUrl = process.env.DATABASE_URL;
export const dynamicSetting = process.env[settingName];

declare const settingName: string;
