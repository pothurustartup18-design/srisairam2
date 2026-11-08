import { Schema } from 'mongoose';

/**
 * Fills schema defaults into a plain object returned by `.lean()`, the way
 * hydrating it into a Mongoose document would.
 *
 * `.lean()` skips document hydration (much faster on big result sets) but
 * also skips default values, so a record stored before a defaulted field was
 * added to the schema would come back without that field. Running this on
 * lean results keeps API responses identical to the hydrated version: only
 * paths that are missing (`undefined`) get a default; stored values are never
 * touched. Mutates and returns `obj`.
 */
export function applySchemaDefaults<T>(schema: Schema, obj: T): T {
  if (!obj || typeof obj !== 'object') return obj;
  const target = obj as any;

  schema.eachPath((path: string, type: any) => {
    if (path.includes('.$*')) return; // map value types are handled with their map below

    const current = getPath(target, path);

    if (type.$isMongooseDocumentArray) {
      if (current === undefined) setPath(target, path, []);
      else if (Array.isArray(current)) {
        for (const el of current) applySchemaDefaults(type.schema, el);
      }
      return;
    }
    if (type.$isMongooseArray) {
      if (current === undefined) setPath(target, path, []);
      return;
    }
    if (type.$isSingleNested) {
      if (current && typeof current === 'object') applySchemaDefaults(type.schema, current);
      else if (current === undefined && type.defaultValue !== undefined) setPath(target, path, resolveDefault(type, target));
      return;
    }
    if (type.instance === 'Map') {
      const valueType: any = schema.path(`${path}.$*`);
      if (current && typeof current === 'object' && valueType?.schema) {
        for (const v of Object.values(current)) applySchemaDefaults(valueType.schema, v);
      } else if (current === undefined && type.defaultValue !== undefined) {
        setPath(target, path, resolveDefault(type, target));
      }
      return;
    }

    if (current === undefined && type.defaultValue !== undefined) {
      setPath(target, path, resolveDefault(type, target));
    }
  });
  return obj;
}

function resolveDefault(type: any, scope: any): any {
  const dv = type.defaultValue;
  return typeof dv === 'function' ? dv.call(scope) : dv;
}

function getPath(obj: any, path: string): any {
  let cur = obj;
  for (const key of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[key];
  }
  return cur;
}

function setPath(obj: any, path: string, value: any): void {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}
