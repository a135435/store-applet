export function isProdEnv(): boolean {
    return import.meta.env.PROD;
  }
  
  export function isTestEnv(): boolean {
    return import.meta.env.PROD && import.meta.env.VITE_SYS_ENV == 'TEST';
  }
  
  
  export function isDevEnv(): boolean {
    return import.meta.env.DEV;
  }
  
  