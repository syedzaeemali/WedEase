import {
  pricingUnits,
  vendorCategories,
  type VendorProfile,
  type VendorServiceInput,
  type VendorWorkspaceState,
} from "../../features/vendor/model.ts";
import type { VendorWorkspaceRepository } from "../../repositories/vendor/local-storage-vendor-repository.ts";

export class VendorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VendorValidationError";
  }
}

type IdFactory = () => string;
type DelayProvider = () => Promise<void>;

function limitedText(value: string, label: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new VendorValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return normalized;
}

function requiredText(value: string, label: string, maxLength: number): string {
  const normalized = limitedText(value, label, maxLength);
  if (!normalized) throw new VendorValidationError(`${label} is required.`);
  return normalized;
}

function validateProfile(input: VendorProfile): VendorProfile {
  if (!vendorCategories.includes(input.category)) throw new VendorValidationError("Choose a valid business category.");
  const profile: VendorProfile = {
    businessName: requiredText(input.businessName, "Business name", 120),
    category: input.category,
    city: requiredText(input.city, "City", 80),
    phone: requiredText(input.phone, "Phone number", 20),
    email: requiredText(input.email, "Email", 254),
    description: limitedText(input.description, "Description", 600),
  };
  const digitCount = profile.phone.replace(/\D/g, "").length;
  if (!/^\+?[\d\s()-]+$/.test(profile.phone) || digitCount < 7 || digitCount > 15) {
    throw new VendorValidationError("Enter a valid phone number.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
    throw new VendorValidationError("Enter a valid email address.");
  }
  return profile;
}

function validateService(input: VendorServiceInput): VendorServiceInput {
  if (!pricingUnits.includes(input.unit)) throw new VendorValidationError("Choose a valid pricing unit.");
  if (!Number.isSafeInteger(input.price) || input.price <= 0) {
    throw new VendorValidationError("Price must be a whole number of rupees greater than zero.");
  }
  return {
    name: requiredText(input.name, "Service name", 120),
    description: limitedText(input.description, "Service description", 400),
    price: input.price,
    unit: input.unit,
    isActive: input.isActive,
  };
}

export class VendorWorkspaceService {
  private readonly repository: VendorWorkspaceRepository;
  private readonly createId: IdFactory;
  private readonly simulateLatency: DelayProvider;

  constructor(
    repository: VendorWorkspaceRepository,
    createId: IdFactory = () => crypto.randomUUID(),
    simulateLatency: DelayProvider = () => new Promise((resolve) => setTimeout(resolve, 120)),
  ) {
    this.repository = repository;
    this.createId = createId;
    this.simulateLatency = simulateLatency;
  }

  async getWorkspace(): Promise<VendorWorkspaceState> {
    await this.simulateLatency();
    return this.repository.load();
  }

  async updateProfile(input: VendorProfile): Promise<VendorWorkspaceState> {
    const profile = validateProfile(input);
    return this.change((state) => { state.profile = profile; });
  }

  async saveService(input: VendorServiceInput, serviceId?: string): Promise<VendorWorkspaceState> {
    const values = validateService(input);
    return this.change((state) => {
      const duplicate = state.services.some((service) =>
        service.id !== serviceId && service.name.toLowerCase() === values.name.toLowerCase());
      if (duplicate) throw new VendorValidationError("You already have a service with that name.");
      if (serviceId === undefined) {
        state.services.push({ id: this.createId(), ...values });
        return;
      }
      const index = state.services.findIndex((service) => service.id === serviceId);
      if (index === -1) throw new VendorValidationError("That service no longer exists.");
      state.services[index] = { id: serviceId, ...values };
    });
  }

  async toggleService(serviceId: string): Promise<VendorWorkspaceState> {
    return this.change((state) => {
      const service = state.services.find((candidate) => candidate.id === serviceId);
      if (!service) throw new VendorValidationError("That service no longer exists.");
      service.isActive = !service.isActive;
    });
  }

  async deleteService(serviceId: string): Promise<VendorWorkspaceState> {
    return this.change((state) => {
      state.services = state.services.filter((service) => service.id !== serviceId);
    });
  }

  private async change(update: (state: VendorWorkspaceState) => void): Promise<VendorWorkspaceState> {
    await this.simulateLatency();
    const state = structuredClone(await this.repository.load());
    update(state);
    await this.repository.save(state);
    return state;
  }
}
