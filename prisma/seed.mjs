import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = {
    supplies: ['medical', 'food', 'clothing', 'water', 'tools'],
    rescue: ['confined_space', 'collapsed_building', 'height', 'medical_evacuation', 'aquatic'],
    staff: ['medical_doctor', 'psychologist', 'structural_engineer', 'firefighter'],
  };

  console.log('Seeding subcategories...');

  for (const [parentCategory, subcategoryNames] of Object.entries(categories)) {
    for (const subcategoryName of subcategoryNames) {
      await prisma.subcategory.upsert({
        where: {
          parentCategory_subcategoryName: {
            parentCategory,
            subcategoryName,
          },
        },
        update: {},
        create: {
          parentCategory,
          subcategoryName,
        },
      });
    }
  }

  console.log('Seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
