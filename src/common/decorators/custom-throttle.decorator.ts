import { Throttle } from '@nestjs/throttler';

export const ThrottleAuth = () =>
  Throttle({ default: { limit: 20, ttl: 60000 } });
export const ThrottleStrict = () =>
  Throttle({ default: { limit: 10, ttl: 60000 } });
