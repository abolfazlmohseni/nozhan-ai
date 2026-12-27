import { describe, expect, it } from 'vitest';
import { OPENAPI_DOCUMENT } from './openapi.document.js';

describe('OpenAPI 3.1 Contract Completeness (All Endpoints)', () => {
  it('ensures every JSON requestBody has typed schema properties and every 200/201/202 response has schema + realistic example', () => {
    const missingReqProps: string[] = [];
    const missingResContent: string[] = [];
    let totalOps = 0;

    for (const [pathKey, methods] of Object.entries(OPENAPI_DOCUMENT.paths)) {
      for (const [methodKey, rawOp] of Object.entries(methods)) {
        totalOps++;
        const op = rawOp as Record<string, unknown>;
        const label = `${methodKey.toUpperCase()} ${pathKey}`;

        const reqBody = op.requestBody as { content?: Record<string, { schema?: Record<string, unknown>; example?: unknown }> } | undefined;
        const jsonReq = reqBody?.content?.['application/json'];
        if (jsonReq) {
          const schema = jsonReq.schema;
          const hasRef = typeof schema?.$ref === 'string';
          const hasArrayItems = schema?.type === 'array' && Boolean(schema.items);
          const props = schema?.properties as Record<string, unknown> | undefined;
          const hasProps = Boolean(props && Object.keys(props).length > 0);
          if (!hasRef && !hasArrayItems && !hasProps) {
            missingReqProps.push(label);
          }
        }

        const responses = op.responses as Record<string, Record<string, unknown>> | undefined;
        for (const code of ['200', '201', '202']) {
          const resObj = responses?.[code];
          if (!resObj) continue;
          const content = resObj.content as Record<string, { schema?: Record<string, unknown>; example?: unknown }> | undefined;
          if (!content) {
            missingResContent.push(`${label} (${code})`);
            continue;
          }
          const jsonRes = content['application/json'];
          if (jsonRes && (!jsonRes.schema || jsonRes.example === undefined)) {
            missingResContent.push(`${label} (${code} missing schema/example)`);
          }
        }
      }
    }

    expect(totalOps).toBeGreaterThan(250);
    expect(missingReqProps).toEqual([]);
    expect(missingResContent).toEqual([]);
  });
});
