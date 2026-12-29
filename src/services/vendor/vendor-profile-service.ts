import type { Identity } from "../../features/auth/model.ts";
import { vendorCategories, type VendorProfile, type VendorProfileInput } from "../../features/vendor/model.ts";
import { limitedText, oneOf, requiredText, validEmail, validPhone, ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository } from "../../repositories/shared/collection-repository.ts";
import { requireVendorId } from "../auth/access-policy.ts";

export class VendorProfileService {
  private readonly vendorId: string;
  private readonly vendors: CollectionRepository<VendorProfile>;

  constructor(identity: Identity, vendors: CollectionRepository<VendorProfile>) {
    this.vendorId = requireVendorId(identity);
    this.vendors = vendors;
  }

  async getProfile(): Promise<VendorProfile> {
    const profile = await this.vendors.getById(this.vendorId);
    if (!profile) throw new ValidationError("Your vendor profile could not be found.");
    return profile;
  }

  async updateProfile(input: VendorProfileInput): Promise<void> {
    const current = await this.getProfile();
    await this.vendors.save({
      // Taken from the saved record: a vendor cannot change its own ID or listing status.
      id: current.id,
      status: current.status,
      businessName: requiredText(input.businessName, "Business name", 120),
      ownerName: requiredText(input.ownerName, "Owner name", 120),
      email: validEmail(input.email),
      phone: validPhone(input.phone),
      category: oneOf(input.category, vendorCategories, "business category"),
      city: requiredText(input.city, "City", 80),
      description: limitedText(input.description, "Description", 600),
    });
  }
}
