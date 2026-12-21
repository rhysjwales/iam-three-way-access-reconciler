/** Built-in synthetic demo: the fictional Taff Valley Treasury cutover at Taff Valley Services. */
import appCsv from './application-export.csv?raw';
import adCsv from './ad-group-members.csv?raw';
import spCsv from './sailpoint-accounts.csv?raw';
import mappingCsv from './mapping.csv?raw';

export interface DemoFile {
  fileName: string;
  text: string;
}

export const DEMO_FILES: Record<'app' | 'ad' | 'sp' | 'mapping', DemoFile> = {
  app: { fileName: 'application-export.csv (demo)', text: appCsv },
  ad: { fileName: 'ad-group-members.csv (demo)', text: adCsv },
  sp: { fileName: 'sailpoint-accounts.csv (demo)', text: spCsv },
  mapping: { fileName: 'mapping.csv (demo)', text: mappingCsv },
};

export const DEMO_LABEL = 'Taff Valley Treasury cutover (fictional)';
