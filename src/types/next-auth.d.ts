declare module "next-auth" {
  interface User {
    username: string;
  }

  interface Session {
    user: {
      id: string;
      username: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

// next-auth/jwt only re-exports this module, so the augmentation must target it.
declare module "@auth/core/jwt" {
  interface JWT {
    username?: string;
    email?: string | null;
  }
}

export {};
