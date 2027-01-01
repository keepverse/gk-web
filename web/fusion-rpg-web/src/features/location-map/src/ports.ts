import type { CommandOutcome, LocationCommand, LocationRef, LocationView } from "./contracts.ts";

export interface LocationReadPort {
  read(ref: LocationRef): Promise<LocationView>;
}

export interface LocationCommandPort {
  submit(ref: LocationRef, command: LocationCommand): Promise<CommandOutcome>;
}

export interface LocationPorts {
  read: LocationReadPort;
  command: LocationCommandPort;
}
