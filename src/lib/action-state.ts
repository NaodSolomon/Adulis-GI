/** Result of a form Server Action: errors (with submitted values for re-display) or a success message. */
export interface ActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  ok?: string;
}
