/**
 * The friend passed the access check, but their record could not be read or
 * written. It carries no cause: database errors can quote personal data.
 */
export class FriendRecordUnavailableError extends Error {
  constructor() {
    super("Friend record unavailable");
    this.name = "FriendRecordUnavailableError";
  }
}
