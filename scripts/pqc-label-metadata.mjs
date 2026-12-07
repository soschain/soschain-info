const printedSystems = new Map([
  ['http://snomed.info/sct', 'info.snomed.sct'],
  ['http://loinc.org', 'org.loinc'],
  ['http://hl7.org/fhir/sid/cvx', 'org.hl7.fhir.sid.cvx'],
  ['http://www.whocc.no/atcvet', 'no.whocc.atcvet'],
  ['http://www.ilo.org/public/english/bureau/stat/isco/isco08/', 'org.ilo.isco'],
]);

const profiles = {
  Immunization: { date: 'occurrenceDateTime', concept: 'vaccineCode', token: 'vaccine-code' },
  Observation: { date: 'effectiveDateTime', concept: 'code', token: 'code' },
  Procedure: { date: 'performedDateTime', concept: 'code', token: 'code' },
  DiagnosticReport: { date: 'effectiveDateTime', concept: 'code', token: 'code' },
  AllergyIntolerance: { date: 'recordedDate', concept: 'code', token: 'code' },
  PractitionerRole: { concept: 'code', token: 'role' },
};

function dateForPrint(value) {
  if (typeof value !== 'string') return undefined;
  if (/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return value;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return undefined;
  const utc = new Date(milliseconds).toISOString();
  const fraction = value.match(/\.(\d+)/)?.[1];
  return utc.slice(0, 19) + (fraction ? `.${fraction}` : '') + 'Z';
}

function terminologyToken(value) {
  if (typeof value === 'string') return /^[^|\s]+\|[^|]+$/.test(value) ? value : undefined;
  const concepts = Array.isArray(value) ? value : [value];
  const coding = concepts.flatMap(concept => concept?.coding ?? []).find(entry => entry.system && entry.code);
  if (coding) return `${printedSystems.get(coding.system) ?? coding.system}|${coding.code}`;
}

export function labelLines(resource) {
  const type = resource.resourceType ?? resource.type?.split('.').at(-1);
  if (!type) throw new Error('The credential needs a resource type');
  const jsonApi = resource.attributes;
  if (type === 'Person' || type === 'Patient') {
    const identifier = jsonApi?.identifier ?? resource.identifier?.find(item => item.value?.startsWith('did:web:'))?.value;
    const did = typeof identifier === 'string' && identifier.startsWith('did:web:') ? identifier : undefined;
    const terminalNumber = did?.match(/:(\d{21})$/)?.[1];
    const printedNumber = terminalNumber ?? resource.identifier?.find(item => /^\d{21}$/.test(item.value ?? ''))?.value;
    return [type, did, printedNumber].filter(Boolean);
  }
  const profile = profiles[type] ?? { concept: 'code', token: 'code' };
  const date = dateForPrint(jsonApi ? jsonApi.date : resource[profile.date]);
  const code = terminologyToken(jsonApi ? jsonApi[profile.token] : resource[profile.concept]);
  return [date ? `${type} · ${date}` : type, code].filter(Boolean);
}
